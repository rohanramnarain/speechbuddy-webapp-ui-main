import "https://deno.land/x/xhr@0.1.0/mod.ts";
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

// Rate limiting: 30 requests per 5 minutes
const RATE_LIMIT_WINDOW = 5 * 60 * 1000; // 5 minutes in milliseconds
const RATE_LIMIT_MAX_REQUESTS = 30;

interface RequestBody {
  studentId: string;
  sourceFileId?: string;
  rawText?: string;
  numQuestions: number;
  difficulty: 'easy' | 'medium' | 'hard';
  goal?: string;
  pillar?: string;
  backgroundSummary: string;
}

interface QuestionAnswer {
  question: string;
  answer: string;
}

serve(async (req) => {
  // Handle CORS preflight requests
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  const startTime = Date.now();
  let outcome = 'error';
  let errorMessage = '';
  let studentId = '';
  let sourceFileId = null;
  let numQuestions = 0;

  try {
    // Initialize Supabase client
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY')!;
    const supabase = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: req.headers.get('Authorization')! } },
    });

    // Get authenticated user
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }

    // Check user role and permissions
    const { data: userRole } = await supabase.rpc('get_user_role', { _user_id: user.id });
    if (!userRole || (userRole !== 'ADMIN' && userRole !== 'SLP')) {
      return new Response(JSON.stringify({ error: 'Forbidden: Insufficient permissions' }), {
        status: 403,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }

    // Rate limiting check
    const { data: rateLimitData, error: rateLimitError } = await supabase
      .from('rate_limits')
      .select('*')
      .eq('user_id', user.id)
      .eq('endpoint', 'generate_questions')
      .single();

    const now = new Date();
    
    if (rateLimitData) {
      const windowStart = new Date(rateLimitData.window_start);
      const timeDiff = now.getTime() - windowStart.getTime();
      
      if (timeDiff < RATE_LIMIT_WINDOW) {
        if (rateLimitData.request_count >= RATE_LIMIT_MAX_REQUESTS) {
          return new Response(JSON.stringify({ error: 'Rate limit exceeded. Please try again later.' }), {
            status: 429,
            headers: { ...corsHeaders, 'Content-Type': 'application/json' }
          });
        }
        
        // Update request count
        await supabase
          .from('rate_limits')
          .update({ request_count: rateLimitData.request_count + 1 })
          .eq('user_id', user.id)
          .eq('endpoint', 'generate_questions');
      } else {
        // Reset window
        await supabase
          .from('rate_limits')
          .update({ request_count: 1, window_start: now.toISOString() })
          .eq('user_id', user.id)
          .eq('endpoint', 'generate_questions');
      }
    } else {
      // Create new rate limit entry
      await supabase
        .from('rate_limits')
        .insert({
          user_id: user.id,
          endpoint: 'generate_questions',
          request_count: 1,
          window_start: now.toISOString()
        });
    }

    // Parse and validate request body
    const requestBody: RequestBody = await req.json();
    studentId = requestBody.studentId;
    sourceFileId = requestBody.sourceFileId || null;
    numQuestions = requestBody.numQuestions || 10;

    if (!studentId || (!sourceFileId && !requestBody.rawText)) {
      errorMessage = 'Missing required fields: studentId and either sourceFileId or rawText';
      throw new Error(errorMessage);
    }

    // Verify student access for SLPs
    if (userRole === 'SLP') {
      const { data: student, error: studentError } = await supabase
        .from('students')
        .select('assigned_slp_id')
        .eq('id', studentId)
        .single();

      if (studentError || !student || student.assigned_slp_id !== user.id) {
        errorMessage = 'Forbidden: You can only generate questions for your assigned students';
        return new Response(JSON.stringify({ error: errorMessage }), {
          status: 403,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        });
      }
    }

    // Get source text
    let sourceText = requestBody.rawText || '';
    if (sourceFileId) {
      const { data: sourceFile, error: sourceFileError } = await supabase
        .from('source_files')
        .select('content')
        .eq('id', sourceFileId)
        .single();

      if (sourceFileError) {
        errorMessage = 'Source file not found';
        throw new Error(errorMessage);
      }
      
      sourceText = sourceFile.content;
    }

    // Trim and cap text to ~10k characters
    sourceText = sourceText.trim().substring(0, 10000);

    // Parse background summary for prompt
    const backgroundParts = requestBody.backgroundSummary.split(',').map(s => s.trim());
    const grade = backgroundParts.find(p => p.toLowerCase().includes('grade'))?.replace(/grade:?/i, '').trim() || 'Unknown';
    const dob = backgroundParts.find(p => p.match(/\d{1,2}\/\d{2}/))?.trim() || 'Unknown';
    const diagnosis = backgroundParts.find(p => p.toLowerCase().includes('diagnosis'))?.replace(/diagnosis:?/i, '').trim() || 'None specified';
    const iepGoal = backgroundParts.find(p => p.toLowerCase().includes('iep'))?.replace(/iep goal:?/i, '').trim() || 'General communication improvement';

    // Prepare Gemini API request
    const geminiApiKey = Deno.env.get('GEMINI_API_KEY');
    if (!geminiApiKey) {
      errorMessage = 'Gemini API key not configured';
      throw new Error(errorMessage);
    }

    const systemPrompt = "You are SpeechBuddy, an SLP assistant. Generate concise, grade-appropriate questions with single, unambiguous model answers. Keep clinical tone friendly and supportive. Do not include private health info.";
    
    const userPrompt = `BACKGROUND:
Grade: ${grade}
DOB (MM/YY): ${dob}
Diagnosis: ${diagnosis}
IEP Goal: ${iepGoal}
Goal emphasis: ${requestBody.goal || 'General comprehension'}
Pillar emphasis: ${requestBody.pillar || 'Reading comprehension'}

SOURCE TEXT:
${sourceText}

INSTRUCTIONS:
- Create exactly ${numQuestions} Q&A pairs.
- Difficulty: ${requestBody.difficulty}.
- Vary question forms (WH, main idea, inference, vocabulary-in-context, articulation prompts if relevant).
- Keep each answer 1–3 sentences.
- Output strictly as JSON array of {question, answer}.`;

    const geminiPayload = {
      contents: [{
        parts: [{
          text: `${systemPrompt}\n\n${userPrompt}`
        }]
      }],
      generationConfig: {
        temperature: 0.7,
        topK: 40,
        topP: 0.95,
        maxOutputTokens: 2048,
      }
    };

    let retries = 0;
    const maxRetries = 2;
    let geminiResponse: Response | undefined;

    while (retries <= maxRetries) {
      try {
        // Add jitter delay for retries
        if (retries > 0) {
          const jitter = Math.random() * 1000 * retries;
          await new Promise(resolve => setTimeout(resolve, jitter));
        }

        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 25000); // 25s timeout

        geminiResponse = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${geminiApiKey}`,
          {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
            },
            body: JSON.stringify(geminiPayload),
            signal: controller.signal,
          }
        );

        clearTimeout(timeoutId);

        if (geminiResponse.ok) {
          break;
        } else if (geminiResponse.status >= 500 && retries < maxRetries) {
          retries++;
          continue;
        } else {
          const errorText = await geminiResponse.text();
          errorMessage = `Gemini API error: ${geminiResponse.status} - ${errorText}`;
          throw new Error(errorMessage);
        }
      } catch (error) {
        if (error instanceof Error) {
          if (error.name === 'AbortError') {
            errorMessage = 'Request timeout after 25 seconds';
            throw new Error(errorMessage);
          } else if (retries < maxRetries && error.message.includes('5')) {
            retries++;
            continue;
          }
        }
        throw error;
      }
    }

    if (!geminiResponse || !geminiResponse.ok) {
      errorMessage = 'Failed to get valid response from Gemini API';
      throw new Error(errorMessage);
    }

    const geminiData = await geminiResponse.json();
    
    if (!geminiData.candidates || !geminiData.candidates[0] || !geminiData.candidates[0].content) {
      errorMessage = 'Invalid response from Gemini API';
      throw new Error(errorMessage);
    }

    const generatedText = geminiData.candidates[0].content.parts[0].text;
    
    // Parse JSON response and sanitize
    let questions: QuestionAnswer[];
    try {
      // Clean the response to extract JSON
      const jsonMatch = generatedText.match(/\[[\s\S]*\]/);
      if (!jsonMatch) {
        throw new Error('No JSON array found in response');
      }
      
      questions = JSON.parse(jsonMatch[0]);
      
      // Validate and sanitize questions
      if (!Array.isArray(questions) || questions.length !== numQuestions) {
        errorMessage = `Expected ${numQuestions} questions, got ${Array.isArray(questions) ? questions.length : 'invalid format'}`;
        throw new Error(errorMessage);
      }

      // Sanitize output
      questions = questions.map(item => ({
        question: String(item.question || '').trim().substring(0, 500),
        answer: String(item.answer || '').trim().substring(0, 1000)
      })).filter(item => item.question && item.answer);

    } catch (parseError) {
      const errorMsg = parseError instanceof Error ? parseError.message : 'Unknown parsing error';
      errorMessage = `Failed to parse generated questions: ${errorMsg}`;
      throw new Error(errorMessage);
    }

    outcome = 'ok';
    const elapsedMs = Date.now() - startTime;

    // Log to audit table
    await supabase.from('audit_log').insert({
      actor_user_id: user.id,
      student_id: studentId,
      source_file_id: sourceFileId,
      num_questions: questions.length,
      duration_ms: elapsedMs,
      outcome: outcome
    });

    console.log(`Generated ${questions.length} questions for student ${studentId} by user ${user.id} in ${elapsedMs}ms`);

    return new Response(JSON.stringify({
      items: questions,
      meta: {
        model: 'gemini-1.5-flash',
        tokens: geminiData.usageMetadata?.totalTokenCount || 0,
        elapsedMs
      }
    }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });

  } catch (error) {
    const elapsedMs = Date.now() - startTime;
    const errorMsg = error instanceof Error ? error.message : 'Unknown error';
    console.error('Error in generate-questions function:', error);
    
    // Log error to audit table if we have user info
    try {
      const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
      const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY')!;
      const supabase = createClient(supabaseUrl, supabaseAnonKey, {
        global: { headers: { Authorization: req.headers.get('Authorization')! } },
      });

      const { data: { user } } = await supabase.auth.getUser();
      
      if (user) {
        await supabase.from('audit_log').insert({
          actor_user_id: user.id,
          student_id: studentId || null,
          source_file_id: sourceFileId,
          num_questions: numQuestions,
          duration_ms: elapsedMs,
          outcome: 'error',
          error_message: errorMessage || errorMsg
        });
      }
    } catch (auditError) {
      console.error('Failed to log error to audit table:', auditError);
    }

    const finalErrorMessage = errorMessage || errorMsg || 'Internal server error';

    return new Response(JSON.stringify({ 
      error: finalErrorMessage
    }), {
      status: finalErrorMessage.includes('Unauthorized') ? 401 : 
             finalErrorMessage.includes('Forbidden') ? 403 :
             finalErrorMessage.includes('Rate limit') ? 429 : 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});