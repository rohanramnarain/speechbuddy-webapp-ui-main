import { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { StatusChip } from '@/components/ui/status-chip';
import { Badge } from '@/components/ui/badge';
import { 
  FileText, 
  Play, 
  CheckCircle, 
  Edit, 
  BarChart3, 
  Lightbulb,
  Clock,
  Calendar
} from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { format, formatDistanceToNow } from 'date-fns';

interface ActivityEvent {
  id: string;
  type: 'assignment_created' | 'assignment_opened' | 'assignment_completed' | 'notes_saved' | 'metrics_finalized' | 'insight_generated';
  title: string;
  description?: string;
  timestamp: string;
  metadata?: {
    assignment_id?: string;
    assignment_title?: string;
    note_count?: number;
    metrics_count?: number;
    insight_type?: string;
  };
}

interface ActivityTimelineProps {
  studentId: string;
}

export function ActivityTimeline({ studentId }: ActivityTimelineProps) {
  const [activities, setActivities] = useState<ActivityEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const { toast } = useToast();

  useEffect(() => {
    loadActivities();
  }, [studentId]);

  const loadActivities = async () => {
    try {
      setLoading(true);

      // Load assignments and their status changes
      const { data: assignments, error: assignmentsError } = await supabase
        .from('assignments')
        .select(`
          id,
          title,
          status,
          created_at,
          opened_at,
          completed_at,
          notes,
          notes_last_saved,
          is_finalized
        `)
        .eq('student_id', studentId)
        .order('created_at', { ascending: false });

      if (assignmentsError) throw assignmentsError;

      // Load insights
      const { data: insights, error: insightsError } = await supabase
        .from('insights')
        .select('id, summary_text, generation_mode, created_at')
        .eq('student_id', studentId)
        .order('created_at', { ascending: false });

      if (insightsError) throw insightsError;

      // Load assignment metrics
      const { data: metrics, error: metricsError } = await supabase
        .from('assignment_metrics')
        .select(`
          id,
          assignment_id,
          is_finalized,
          finalized_at,
          created_at,
          assignments!inner(title)
        `)
        .eq('assignments.student_id', studentId)
        .order('created_at', { ascending: false });

      if (metricsError) throw metricsError;

      // Convert to activity events
      const events: ActivityEvent[] = [];

      // Assignment events
      assignments?.forEach(assignment => {
        // Assignment created
        events.push({
          id: `assignment_created_${assignment.id}`,
          type: 'assignment_created',
          title: 'Assignment Created',
          description: `"${assignment.title}" was created`,
          timestamp: assignment.created_at,
          metadata: {
            assignment_id: assignment.id,
            assignment_title: assignment.title
          }
        });

        // Assignment opened
        if (assignment.opened_at) {
          events.push({
            id: `assignment_opened_${assignment.id}`,
            type: 'assignment_opened',
            title: 'Assignment Opened',
            description: `Student started "${assignment.title}"`,
            timestamp: assignment.opened_at,
            metadata: {
              assignment_id: assignment.id,
              assignment_title: assignment.title
            }
          });
        }

        // Assignment completed
        if (assignment.completed_at) {
          events.push({
            id: `assignment_completed_${assignment.id}`,
            type: 'assignment_completed',
            title: 'Assignment Completed',
            description: `"${assignment.title}" was completed`,
            timestamp: assignment.completed_at,
            metadata: {
              assignment_id: assignment.id,
              assignment_title: assignment.title
            }
          });
        }

        // Notes saved
        if (assignment.notes && assignment.notes_last_saved) {
          events.push({
            id: `notes_saved_${assignment.id}`,
            type: 'notes_saved',
            title: 'Notes Updated',
            description: `Notes saved for "${assignment.title}"`,
            timestamp: assignment.notes_last_saved,
            metadata: {
              assignment_id: assignment.id,
              assignment_title: assignment.title
            }
          });
        }
      });

      // Metrics events
      metrics?.forEach(metric => {
        if (metric.is_finalized && metric.finalized_at) {
          events.push({
            id: `metrics_finalized_${metric.id}`,
            type: 'metrics_finalized',
            title: 'Metrics Finalized',
            description: `Performance metrics finalized for "${(metric as any).assignments?.title}"`,
            timestamp: metric.finalized_at,
            metadata: {
              assignment_id: metric.assignment_id,
              assignment_title: (metric as any).assignments?.title
            }
          });
        }
      });

      // Insight events
      insights?.forEach(insight => {
        events.push({
          id: `insight_generated_${insight.id}`,
          type: 'insight_generated',
          title: 'Insight Generated',
          description: `New ${insight.generation_mode} insight generated`,
          timestamp: insight.created_at,
          metadata: {
            insight_type: insight.generation_mode
          }
        });
      });

      // Sort by timestamp descending
      events.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());

      setActivities(events);
    } catch (error) {
      toast({
        title: "Error loading activity",
        description: "Could not load student activity timeline.",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const getEventIcon = (type: ActivityEvent['type']) => {
    switch (type) {
      case 'assignment_created':
        return <FileText className="w-4 h-4 text-blue-600" />;
      case 'assignment_opened':
        return <Play className="w-4 h-4 text-amber-600" />;
      case 'assignment_completed':
        return <CheckCircle className="w-4 h-4 text-green-600" />;
      case 'notes_saved':
        return <Edit className="w-4 h-4 text-purple-600" />;
      case 'metrics_finalized':
        return <BarChart3 className="w-4 h-4 text-indigo-600" />;
      case 'insight_generated':
        return <Lightbulb className="w-4 h-4 text-yellow-600" />;
      default:
        return <Clock className="w-4 h-4 text-gray-600" />;
    }
  };

  const getEventColor = (type: ActivityEvent['type']) => {
    switch (type) {
      case 'assignment_created':
        return 'border-blue-200 bg-blue-50';
      case 'assignment_opened':
        return 'border-amber-200 bg-amber-50';
      case 'assignment_completed':
        return 'border-green-200 bg-green-50';
      case 'notes_saved':
        return 'border-purple-200 bg-purple-50';
      case 'metrics_finalized':
        return 'border-indigo-200 bg-indigo-50';
      case 'insight_generated':
        return 'border-yellow-200 bg-yellow-50';
      default:
        return 'border-gray-200 bg-gray-50';
    }
  };

  if (loading) {
    return (
      <Card>
        <CardContent className="p-6">
          <div className="flex items-center justify-center">
            <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-primary"></div>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Calendar className="w-5 h-5" />
          Activity Timeline ({activities.length} events)
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-6">
        {activities.length === 0 ? (
          <div className="text-center py-8">
            <Clock className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
            <p className="text-muted-foreground">No activity recorded yet.</p>
          </div>
        ) : (
          <div className="relative">
            {/* Timeline line */}
            <div className="absolute left-6 top-0 bottom-0 w-px bg-border"></div>
            
            <div className="space-y-6">
              {activities.map((activity, index) => (
                <div key={activity.id} className="relative flex items-start space-x-4">
                  {/* Timeline dot */}
                  <div className={`flex-shrink-0 w-12 h-12 rounded-full border-2 flex items-center justify-center ${getEventColor(activity.type)}`}>
                    {getEventIcon(activity.type)}
                  </div>
                  
                  {/* Event content */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between">
                      <div>
                        <h4 className="text-sm font-medium text-foreground">
                          {activity.title}
                        </h4>
                        {activity.description && (
                          <p className="text-sm text-muted-foreground mt-1">
                            {activity.description}
                          </p>
                        )}
                      </div>
                      <div className="text-right">
                        <div className="text-xs text-muted-foreground">
                          {formatDistanceToNow(new Date(activity.timestamp), { addSuffix: true })}
                        </div>
                        <div className="text-xs text-muted-foreground mt-1">
                          {format(new Date(activity.timestamp), 'MMM d, yyyy HH:mm')}
                        </div>
                      </div>
                    </div>
                    
                    {/* Metadata badges */}
                    {activity.metadata && (
                      <div className="flex flex-wrap gap-1 mt-2">
                        {activity.metadata.assignment_title && (
                          <Badge variant="outline" className="text-xs">
                            {activity.metadata.assignment_title}
                          </Badge>
                        )}
                        {activity.metadata.insight_type && (
                          <Badge variant="outline" className="text-xs">
                            {activity.metadata.insight_type} insight
                          </Badge>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}