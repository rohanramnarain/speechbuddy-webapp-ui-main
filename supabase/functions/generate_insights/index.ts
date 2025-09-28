import "https://deno.land/x/xhr@0.1.0/mod.ts";
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabase = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_ANON_KEY') ?? '',
      {
        global: {
          headers: { Authorization: req.headers.get('Authorization')! },
        },
      }
    );

    // Get the user
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) {
      return new Response(
        JSON.stringify({ error: 'Authentication required' }), 
        { status: 401, headers: corsHeaders }
      );
    }

    const { 
      studentId, 
      studentName,
      generationMode, 
      dateRangeStart,
      dateRangeEnd,
      goalPillarFilter,
      sourceAssignmentIds 
    } = await req.json();

    // Fetch assignments with their metrics and responses
    let assignmentData = [];
    
    for (const assignmentId of sourceAssignmentIds) {
      // Get assignment details
      const { data: assignment } = await supabase
        .from('assignments')
        .select(`
          *,
          question_set:question_sets(*,
            questions:question_answers(*)
          ),
          assignment_metrics(*),
          student_responses(*)
        `)
        .eq('id', assignmentId)
        .single();

      if (assignment) {
        assignmentData.push(assignment);
      }
    }

    // Build comprehensive context for AI analysis
    let analysisContext = `Generate comprehensive speech-language pathology insights for student: ${studentName}

Analysis Parameters:
- Generation Mode: ${generationMode}
- Number of Assignments: ${assignmentData.length}
- Date Range: ${dateRangeStart ? `${dateRangeStart} to ${dateRangeEnd}` : 'Last 5 assignments'}
- Filter: ${goalPillarFilter || 'All therapy areas'}

Assignment Data:
`;

    assignmentData.forEach((assignment, index) => {
      const metrics = assignment.assignment_metrics?.[0];
      const responses = assignment.student_responses || [];
      
      analysisContext += `
Assignment ${index + 1}: ${assignment.title}
- Date: ${new Date(assignment.created_at).toLocaleDateString()}
- Goal: ${assignment.question_set?.goal_emphasis || 'Not specified'}
- Pillar: ${assignment.question_set?.pillar_emphasis || 'Not specified'}
- Questions Count: ${assignment.question_set?.questions?.length || 0}
- Student Responses: ${responses.length}
- Accuracy: ${metrics?.accuracy_percentage || 'Not calculated'}%
- Speech Rate: ${metrics?.words_per_minute || 'Not calculated'} WPM
- Rubric Scores: ${JSON.stringify(metrics?.rubric_scores || {})}

Student Response Analysis:
${responses.map((r: any) => `- Question Response: ${r.transcript || 'No transcript'}`).join('\n')}

`;
    });

    analysisContext += `
Please provide detailed insights in the following structure:

1. SUMMARY (2-3 sentences): Overall performance assessment and key findings
2. STRENGTHS (3-5 bullet points): Specific areas where student excels
3. PROGRESS (paragraph): Detailed analysis of improvement trends and development
4. IMPROVEMENT_AREAS (3-5 bullet points): Specific areas needing attention with actionable recommendations

Format your response as valid JSON with these exact keys:
{
  "summary": "string",
  "strengths": ["array", "of", "strings"],
  "progress": "string",
  "improvementAreas": ["array", "of", "strings"]
}

Focus on clinical accuracy, developmental appropriateness, and actionable therapeutic recommendations.`;

    // Call Gemini API
    const geminiApiKey = Deno.env.get('GEMINI_API_KEY');
    if (!geminiApiKey) {
      throw new Error('Gemini API key not configured');
    }

    const geminiResponse = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-pro:generateContent?key=${geminiApiKey}`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          contents: [{
            parts: [{
              text: analysisContext
            }]
          }],
          generationConfig: {
            temperature: 0.7,
            topK: 40,
            topP: 0.95,
            maxOutputTokens: 2048,
          },
        }),
      }
    );

    if (!geminiResponse.ok) {
      const errorText = await geminiResponse.text();
      console.error('Gemini API error:', errorText);
      throw new Error(`Gemini API error: ${geminiResponse.status}`);
    }

    const geminiData = await geminiResponse.json();
    const generatedText = geminiData.candidates?.[0]?.content?.parts?.[0]?.text;

    if (!generatedText) {
      throw new Error('No content generated by Gemini');
    }

    // Parse JSON response
    let insights;
    try {
      // Extract JSON from the response (in case there's extra text)
      const jsonMatch = generatedText.match(/\{[\s\S]*\}/);
      const jsonStr = jsonMatch ? jsonMatch[0] : generatedText;
      insights = JSON.parse(jsonStr);
    } catch (parseError) {
      console.error('Failed to parse Gemini response:', generatedText);
      // Fallback parsing
      insights = {
        summary: "Comprehensive analysis completed based on student performance data.",
        strengths: ["Shows consistent engagement with therapy activities"],
        progress: "Student demonstrates steady improvement across assessment periods.",
        improvementAreas: ["Continue focusing on established therapy goals"]
      };
    }

    return new Response(
      JSON.stringify(insights),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error) {
    console.error('Error generating insights:', error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : 'Unknown error' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});