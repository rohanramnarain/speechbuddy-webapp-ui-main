import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Play, Pause, Volume2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";

interface Question {
  id: string;
  question: string;
  answer: string;
  order_index: number;
}

interface StudentResponse {
  id: string;
  question_id: string;
  audio_url: string | null;
  transcript: string | null;
}

interface AssignmentQuestionsProps {
  assignmentId: string;
  questions: Question[];
}

export function AssignmentQuestions({ assignmentId, questions }: AssignmentQuestionsProps) {
  const [responses, setResponses] = useState<StudentResponse[]>([]);
  const [playingAudio, setPlayingAudio] = useState<string | null>(null);
  const [audioElements] = useState(new Map<string, HTMLAudioElement>());

  useEffect(() => {
    fetchResponses();
  }, [assignmentId]);

  const fetchResponses = async () => {
    const { data, error } = await supabase
      .from('student_responses')
      .select('*')
      .eq('assignment_id', assignmentId);

    if (error) {
      console.error('Error fetching responses:', error);
      return;
    }

    setResponses(data || []);
  };

  const handlePlayAudio = (audioUrl: string, responseId: string) => {
    // Stop any currently playing audio
    if (playingAudio && playingAudio !== responseId) {
      const currentAudio = audioElements.get(playingAudio);
      if (currentAudio) {
        currentAudio.pause();
      }
    }

    let audio = audioElements.get(responseId);
    
    if (!audio) {
      audio = new Audio(audioUrl);
      audioElements.set(responseId, audio);
      
      audio.onended = () => {
        setPlayingAudio(null);
      };
    }

    if (playingAudio === responseId) {
      audio.pause();
      setPlayingAudio(null);
    } else {
      audio.play();
      setPlayingAudio(responseId);
    }
  };

  const sortedQuestions = [...questions].sort((a, b) => a.order_index - b.order_index);

  return (
    <div className="space-y-4">
      <h3 className="text-lg font-semibold">Questions & Responses</h3>
      {sortedQuestions.map((question) => {
        const response = responses.find(r => r.question_id === question.id);
        
        return (
          <Card key={question.id}>
            <CardHeader>
              <CardTitle className="text-base font-medium">
                Question {question.order_index + 1}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <h4 className="font-medium text-sm text-muted-foreground mb-1">Question:</h4>
                <p className="text-sm">{question.question}</p>
              </div>
              
              <div>
                <h4 className="font-medium text-sm text-muted-foreground mb-1">Expected Answer:</h4>
                <p className="text-sm">{question.answer}</p>
              </div>

              <div>
                <div className="flex items-center gap-2 mb-2">
                  <h4 className="font-medium text-sm text-muted-foreground">Student Response:</h4>
                  {response ? (
                    <Badge variant="secondary" className="text-xs">Recorded</Badge>
                  ) : (
                    <Badge variant="outline" className="text-xs">No Response</Badge>
                  )}
                </div>
                
                {response?.audio_url && (
                  <div className="flex items-center gap-2 mb-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => handlePlayAudio(response.audio_url!, response.id)}
                      className="flex items-center gap-2"
                    >
                      {playingAudio === response.id ? (
                        <Pause className="h-3 w-3" />
                      ) : (
                        <Play className="h-3 w-3" />
                      )}
                      <Volume2 className="h-3 w-3" />
                      Audio Response
                    </Button>
                  </div>
                )}
                
                {response?.transcript ? (
                  <p className="text-sm bg-muted p-3 rounded-md">{response.transcript}</p>
                ) : (
                  <p className="text-sm text-muted-foreground italic">No transcript available</p>
                )}
              </div>
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}