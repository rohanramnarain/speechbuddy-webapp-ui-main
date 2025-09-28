import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Loader2, Sparkles, Save, Lock } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { format } from "date-fns";

interface NotesEditorProps {
  assignmentId: string;
  notes: string | null;
  notesLastSaved: string | null;
  isFinalized: boolean;
  onNotesUpdate: (notes: string, lastSaved: string) => void;
}

export function NotesEditor({ 
  assignmentId, 
  notes, 
  notesLastSaved, 
  isFinalized,
  onNotesUpdate 
}: NotesEditorProps) {
  const [currentNotes, setCurrentNotes] = useState(notes || "");
  const [isGenerating, setIsGenerating] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const { toast } = useToast();

  // Auto-save functionality
  useEffect(() => {
    if (isFinalized) return;
    
    const timer = setTimeout(async () => {
      if (currentNotes !== notes) {
        await handleSave();
      }
    }, 2000); // Auto-save after 2 seconds of inactivity

    return () => clearTimeout(timer);
  }, [currentNotes, notes, isFinalized]);

  const handleGenerateDraft = async () => {
    if (isFinalized) return;
    
    setIsGenerating(true);
    try {
      const { data, error } = await supabase.functions.invoke('generate_notes_draft', {
        body: { assignmentId }
      });

      if (error) throw error;

      setCurrentNotes(data.draft);
      toast({
        title: "AI Draft Generated",
        description: "Review and edit the generated notes as needed.",
      });
    } catch (error) {
      console.error('Error generating draft:', error);
      toast({
        title: "Error",
        description: "Failed to generate AI draft. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsGenerating(false);
    }
  };

  const handleSave = async () => {
    if (isFinalized) return;
    
    setIsSaving(true);
    try {
      const now = new Date().toISOString();
      const { error } = await supabase
        .from('assignments')
        .update({ 
          notes: currentNotes,
          notes_last_saved: now 
        })
        .eq('id', assignmentId);

      if (error) throw error;

      onNotesUpdate(currentNotes, now);
      toast({
        title: "Notes Saved",
        description: "Your notes have been saved successfully.",
      });
    } catch (error) {
      console.error('Error saving notes:', error);
      toast({
        title: "Error",
        description: "Failed to save notes. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Card className="h-full">
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-4">
        <CardTitle className="text-lg font-semibold">Session Notes</CardTitle>
        <div className="flex items-center gap-2">
          {isFinalized && (
            <Badge variant="secondary" className="flex items-center gap-1">
              <Lock className="h-3 w-3" />
              Finalized
            </Badge>
          )}
          {!isFinalized && (
            <>
              <Button
                variant="outline"
                size="sm"
                onClick={handleGenerateDraft}
                disabled={isGenerating}
                className="flex items-center gap-2"
              >
                {isGenerating ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Sparkles className="h-4 w-4" />
                )}
                Generate AI Draft
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={handleSave}
                disabled={isSaving || currentNotes === notes}
                className="flex items-center gap-2"
              >
                {isSaving ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Save className="h-4 w-4" />
                )}
                Save
              </Button>
            </>
          )}
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <Textarea
          value={currentNotes}
          onChange={(e) => setCurrentNotes(e.target.value)}
          placeholder={isFinalized ? "Notes are finalized and cannot be edited." : "Enter your session notes here, or generate an AI draft to get started..."}
          className="min-h-[400px] resize-none"
          disabled={isFinalized}
        />
        {notesLastSaved && (
          <div className="text-sm text-muted-foreground">
            Last saved: {format(new Date(notesLastSaved), "MMM d, yyyy 'at' h:mm a")}
          </div>
        )}
      </CardContent>
    </Card>
  );
}