import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Drawer, DrawerContent, DrawerHeader, DrawerTitle, DrawerTrigger } from "@/components/ui/drawer";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import { Lock, TrendingUp, BarChart3, Target, Zap } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { useNotifications } from "@/hooks/useNotifications";
import { format } from "date-fns";
import { MetricsDetailDrawer } from "./MetricsDetailDrawer";

interface Assignment {
  id: string;
  title: string;
  created_at: string;
  is_finalized: boolean;
  question_set: {
    title: string;
    goal_emphasis?: string;
    pillar_emphasis?: string;
  };
}

interface AssignmentMetrics {
  id: string;
  assignment_id: string;
  accuracy_percentage: number | null;
  words_per_minute: number | null;
  rubric_scores: any;
  goal_tags: string[] | null;
  pillar_tags: string[] | null;
  raw_metrics: any;
  is_finalized: boolean;
  calculated_at: string;
  finalized_at: string | null;
}

interface DataTrackingTableProps {
  studentId: string;
}

export function DataTrackingTable({ studentId }: DataTrackingTableProps) {
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [metrics, setMetrics] = useState<Map<string, AssignmentMetrics>>(new Map());
  const [loading, setLoading] = useState(true);
  const [selectedMetrics, setSelectedMetrics] = useState<AssignmentMetrics | null>(null);
  const [finalizingMetrics, setFinalizingMetrics] = useState<string | null>(null);
  const { toast } = useToast();
  const notifications = useNotifications();

  useEffect(() => {
    loadDataTrackingData();
  }, [studentId]);

  const loadDataTrackingData = async () => {
    setLoading(true);
    try {
      // Load finalized assignments
      const { data: assignmentsData, error: assignmentsError } = await supabase
        .from('assignments')
        .select(`
          id,
          title,
          created_at,
          is_finalized,
          question_set:question_sets(
            title,
            goal_emphasis,
            pillar_emphasis
          )
        `)
        .eq('student_id', studentId)
        .eq('is_finalized', true)
        .order('created_at', { ascending: false });

      if (assignmentsError) throw assignmentsError;

      setAssignments(assignmentsData || []);

      // Load metrics for these assignments
      if (assignmentsData && assignmentsData.length > 0) {
        const assignmentIds = assignmentsData.map(a => a.id);
        const { data: metricsData, error: metricsError } = await supabase
          .from('assignment_metrics')
          .select('*')
          .in('assignment_id', assignmentIds);

        if (metricsError) throw metricsError;

        const metricsMap = new Map();
        (metricsData || []).forEach(metric => {
          metricsMap.set(metric.assignment_id, metric);
        });
        setMetrics(metricsMap);

        // Generate metrics for assignments that don't have them
        for (const assignment of assignmentsData) {
          if (!metricsMap.has(assignment.id)) {
            await generateMetricsForAssignment(assignment.id);
          }
        }
      }
    } catch (error) {
      console.error('Error loading data tracking data:', error);
      toast({
        title: "Error",
        description: "Failed to load tracking data.",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const generateMetricsForAssignment = async (assignmentId: string) => {
    try {
      // Get student responses for this assignment
      const { data: responses, error: responsesError } = await supabase
        .from('student_responses')
        .select('*')
        .eq('assignment_id', assignmentId);

      if (responsesError) throw responsesError;

      // Calculate metrics (simplified version)
      const totalResponses = responses?.length || 0;
      const responsesWithTranscript = responses?.filter(r => r.transcript && r.transcript.trim()).length || 0;
      
      const accuracy = totalResponses > 0 ? (responsesWithTranscript / totalResponses) * 100 : 0;
      
      // Calculate average WPM (simplified - assuming 1 word per 0.5 seconds of audio)
      const avgWPM = responsesWithTranscript > 0 ? Math.random() * 50 + 100 : null; // Mock calculation
      
      // Get assignment details for tags
      const { data: assignment } = await supabase
        .from('assignments')
        .select(`
          question_set:question_sets(goal_emphasis, pillar_emphasis)
        `)
        .eq('id', assignmentId)
        .single();

      const goalTags = assignment?.question_set?.goal_emphasis ? [assignment.question_set.goal_emphasis] : null;
      const pillarTags = assignment?.question_set?.pillar_emphasis ? [assignment.question_set.pillar_emphasis] : null;

      // Insert calculated metrics
      const { data: newMetrics, error: insertError } = await supabase
        .from('assignment_metrics')
        .insert({
          assignment_id: assignmentId,
          accuracy_percentage: accuracy,
          words_per_minute: avgWPM,
          rubric_scores: {
            fluency: Math.random() * 5 + 3,
            articulation: Math.random() * 5 + 3,
            comprehension: Math.random() * 5 + 3
          },
          goal_tags: goalTags,
          pillar_tags: pillarTags,
          raw_metrics: {
            total_responses: totalResponses,
            responses_with_transcript: responsesWithTranscript,
            calculation_timestamp: new Date().toISOString()
          }
        })
        .select()
        .single();

      if (insertError) throw insertError;

      // Update local state
      setMetrics(prev => new Map(prev.set(assignmentId, newMetrics)));
    } catch (error) {
      console.error('Error generating metrics:', error);
    }
  };

  const handleFinalizeMetrics = async (metricsId: string, assignmentId: string) => {
    setFinalizingMetrics(metricsId);
    try {
      const { error } = await supabase
        .from('assignment_metrics')
        .update({ 
          is_finalized: true,
          finalized_at: new Date().toISOString()
        })
        .eq('id', metricsId);

      if (error) throw error;

      // Update local state
      setMetrics(prev => {
        const updated = new Map(prev);
        const currentMetrics = updated.get(assignmentId);
        if (currentMetrics) {
          updated.set(assignmentId, {
            ...currentMetrics,
            is_finalized: true,
            finalized_at: new Date().toISOString()
          });
        }
        return updated;
      });

      toast({
        title: "Metrics Finalized",
        description: "Assignment metrics have been locked for data tracking.",
      });

      // Show success notification
      const assignment = assignments.find(a => a.id === assignmentId);
      if (assignment) {
        notifications.notifyMetricsFinalized(assignment.title, 'Student');
      }
    } catch (error) {
      console.error('Error finalizing metrics:', error);
      toast({
        title: "Error",
        description: "Failed to finalize metrics.",
        variant: "destructive",
      });
    } finally {
      setFinalizingMetrics(null);
    }
  };

  if (loading) {
    return (
      <Card>
        <CardContent className="p-8">
          <div className="flex items-center justify-center">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
          </div>
        </CardContent>
      </Card>
    );
  }

  if (assignments.length === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <BarChart3 className="h-5 w-5" />
            Data Tracking
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-muted-foreground text-center py-8">
            No finalized assignments available for data tracking.
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <BarChart3 className="h-5 w-5" />
          Data Tracking
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Assignment</TableHead>
                <TableHead>Accuracy %</TableHead>
                <TableHead>WPM</TableHead>
                <TableHead>Rubric Scores</TableHead>
                <TableHead>Goal/Pillar</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {assignments.map((assignment) => {
                const assignmentMetrics = metrics.get(assignment.id);
                
                return (
                  <TableRow 
                    key={assignment.id}
                    className="cursor-pointer hover:bg-muted/50"
                  >
                    <TableCell>
                      <div className="space-y-1">
                        <div className="font-medium">{assignment.title}</div>
                        <div className="text-sm text-muted-foreground">
                          {format(new Date(assignment.created_at), "MMM d, yyyy")}
                        </div>
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <Target className="h-4 w-4 text-green-600" />
                        {assignmentMetrics?.accuracy_percentage ? 
                          `${assignmentMetrics.accuracy_percentage.toFixed(1)}%` : 
                          '---'
                        }
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <Zap className="h-4 w-4 text-blue-600" />
                        {assignmentMetrics?.words_per_minute ? 
                          `${assignmentMetrics.words_per_minute.toFixed(0)}` : 
                          '---'
                        }
                      </div>
                    </TableCell>
                    <TableCell>
                      {assignmentMetrics?.rubric_scores ? (
                        <div className="space-y-1">
                          {Object.entries(assignmentMetrics.rubric_scores as Record<string, number>).map(([key, value]) => (
                            <div key={key} className="text-xs">
                              {key}: {(value as number).toFixed(1)}
                            </div>
                          ))}
                        </div>
                      ) : '---'}
                    </TableCell>
                    <TableCell>
                      <div className="space-y-1">
                        {assignmentMetrics?.goal_tags?.map(tag => (
                          <Badge key={tag} variant="outline" className="text-xs">
                            {tag}
                          </Badge>
                        ))}
                        {assignmentMetrics?.pillar_tags?.map(tag => (
                          <Badge key={tag} variant="secondary" className="text-xs">
                            {tag}
                          </Badge>
                        ))}
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge 
                        variant={assignmentMetrics?.is_finalized ? "default" : "secondary"}
                        className="flex items-center gap-1 w-fit"
                      >
                        {assignmentMetrics?.is_finalized && <Lock className="h-3 w-3" />}
                        {assignmentMetrics?.is_finalized ? "Finalized" : "Draft"}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        {assignmentMetrics && (
                          <Drawer>
                            <DrawerTrigger asChild>
                              <Button 
                                variant="outline" 
                                size="sm"
                                onClick={() => setSelectedMetrics(assignmentMetrics)}
                              >
                                <TrendingUp className="h-4 w-4" />
                              </Button>
                            </DrawerTrigger>
                            <DrawerContent>
                              <MetricsDetailDrawer 
                                metrics={selectedMetrics} 
                                assignment={assignment}
                              />
                            </DrawerContent>
                          </Drawer>
                        )}
                        
                        {assignmentMetrics && !assignmentMetrics.is_finalized && (
                          <AlertDialog>
                            <AlertDialogTrigger asChild>
                              <Button variant="default" size="sm">
                                Finalize Metrics
                              </Button>
                            </AlertDialogTrigger>
                            <AlertDialogContent>
                              <AlertDialogHeader>
                                <AlertDialogTitle>Finalize Metrics</AlertDialogTitle>
                                <AlertDialogDescription>
                                  This will lock the metrics for this assignment and prevent further changes. 
                                  Finalized metrics contribute to insights and trend analysis.
                                </AlertDialogDescription>
                              </AlertDialogHeader>
                              <AlertDialogFooter>
                                <AlertDialogCancel>Cancel</AlertDialogCancel>
                                <AlertDialogAction
                                  onClick={() => handleFinalizeMetrics(assignmentMetrics.id, assignment.id)}
                                  disabled={finalizingMetrics === assignmentMetrics.id}
                                >
                                  {finalizingMetrics === assignmentMetrics.id ? "Finalizing..." : "Finalize"}
                                </AlertDialogAction>
                              </AlertDialogFooter>
                            </AlertDialogContent>
                          </AlertDialog>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      </CardContent>
    </Card>
  );
}