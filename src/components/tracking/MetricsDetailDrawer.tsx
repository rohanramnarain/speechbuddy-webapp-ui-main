import { DrawerHeader, DrawerTitle } from "@/components/ui/drawer";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { TrendingUp, Target, Zap, BarChart3, Code, Calendar, Lock } from "lucide-react";
import { format } from "date-fns";

interface Assignment {
  id: string;
  title: string;
  created_at: string;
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

interface MetricsDetailDrawerProps {
  metrics: AssignmentMetrics | null;
  assignment: Assignment;
}

export function MetricsDetailDrawer({ metrics, assignment }: MetricsDetailDrawerProps) {
  if (!metrics) return null;

  const TrendSparkline = ({ value, label }: { value: number | null; label: string }) => {
    // Mock sparkline data - in real implementation, you'd fetch historical data
    const mockData = Array.from({ length: 10 }, () => Math.random() * 20 + (value || 50) - 10);
    const max = Math.max(...mockData);
    const min = Math.min(...mockData);
    
    return (
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <span className="text-sm font-medium">{label}</span>
          <span className="text-lg font-bold">{value ? value.toFixed(1) : '---'}</span>
        </div>
        <div className="h-12 flex items-end justify-between gap-1">
          {mockData.map((point, index) => {
            const height = ((point - min) / (max - min)) * 100;
            return (
              <div
                key={index}
                className="bg-primary rounded-sm flex-1"
                style={{ height: `${Math.max(height, 2)}%` }}
              />
            );
          })}
        </div>
        <div className="flex items-center gap-1 text-xs text-muted-foreground">
          <TrendingUp className="h-3 w-3 text-green-600" />
          Trending up over time
        </div>
      </div>
    );
  };

  return (
    <div className="p-6 space-y-6 max-h-[80vh] overflow-y-auto">
      <DrawerHeader className="px-0 pt-0">
        <div className="flex items-center justify-between">
          <DrawerTitle className="text-xl">{assignment.title}</DrawerTitle>
          <Badge 
            variant={metrics.is_finalized ? "default" : "secondary"}
            className="flex items-center gap-1"
          >
            {metrics.is_finalized && <Lock className="h-3 w-3" />}
            {metrics.is_finalized ? "Finalized" : "Draft"}
          </Badge>
        </div>
        <p className="text-sm text-muted-foreground">
          {assignment.question_set.title} • {format(new Date(assignment.created_at), "MMM d, yyyy")}
        </p>
      </DrawerHeader>

      {/* Metrics Summary */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm flex items-center gap-2">
              <Target className="h-4 w-4 text-green-600" />
              Accuracy
            </CardTitle>
          </CardHeader>
          <CardContent>
            <TrendSparkline 
              value={metrics.accuracy_percentage} 
              label="Response Accuracy"
            />
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm flex items-center gap-2">
              <Zap className="h-4 w-4 text-blue-600" />
              Speech Rate
            </CardTitle>
          </CardHeader>
          <CardContent>
            <TrendSparkline 
              value={metrics.words_per_minute} 
              label="Words Per Minute"
            />
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm flex items-center gap-2">
              <BarChart3 className="h-4 w-4 text-purple-600" />
              Rubric Average
            </CardTitle>
          </CardHeader>
          <CardContent>
            <TrendSparkline 
              value={metrics.rubric_scores ? 
                Object.values(metrics.rubric_scores as Record<string, number>)
                  .reduce((a, b) => a + b, 0) / Object.keys(metrics.rubric_scores).length 
                : null
              } 
              label="Overall Score"
            />
          </CardContent>
        </Card>
      </div>

      <Separator />

      {/* Detailed Rubric Scores */}
      {metrics.rubric_scores && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Detailed Rubric Scores</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {Object.entries(metrics.rubric_scores as Record<string, number>).map(([category, score]) => (
                <div key={category} className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-medium capitalize">{category}</span>
                    <span className="text-lg font-bold">{score.toFixed(1)}/5</span>
                  </div>
                  <div className="w-full bg-muted rounded-full h-2">
                    <div 
                      className="bg-primary h-2 rounded-full transition-all" 
                      style={{ width: `${(score / 5) * 100}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Tags */}
      <div className="space-y-4">
        <h3 className="font-medium">Therapy Focus Areas</h3>
        <div className="flex flex-wrap gap-2">
          {metrics.goal_tags?.map(tag => (
            <Badge key={tag} variant="outline" className="flex items-center gap-1">
              <Target className="h-3 w-3" />
              {tag}
            </Badge>
          ))}
          {metrics.pillar_tags?.map(tag => (
            <Badge key={tag} variant="secondary" className="flex items-center gap-1">
              <BarChart3 className="h-3 w-3" />
              {tag}
            </Badge>
          ))}
        </div>
      </div>

      <Separator />

      {/* Raw Metrics JSON */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <Code className="h-4 w-4" />
            Raw Metrics Data
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="bg-muted p-4 rounded-md">
            <pre className="text-xs overflow-auto max-h-32">
              {JSON.stringify(metrics.raw_metrics, null, 2)}
            </pre>
          </div>
        </CardContent>
      </Card>

      {/* Metadata */}
      <div className="text-xs text-muted-foreground space-y-1">
        <div className="flex items-center gap-2">
          <Calendar className="h-3 w-3" />
          Calculated: {format(new Date(metrics.calculated_at), "MMM d, yyyy 'at' h:mm a")}
        </div>
        {metrics.finalized_at && (
          <div className="flex items-center gap-2">
            <Lock className="h-3 w-3" />
            Finalized: {format(new Date(metrics.finalized_at), "MMM d, yyyy 'at' h:mm a")}
          </div>
        )}
      </div>
    </div>
  );
}