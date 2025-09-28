import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { TrendingUp, TrendingDown, BarChart3, Target, Zap, Award, Calendar } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { format } from "date-fns";
import { InsightsGenerator } from "@/components/insights/InsightsGenerator";

interface InsightMetrics {
  totalFinalizedAssignments: number;
  averageAccuracy: number;
  averageWPM: number;
  accuracyTrend: number;
  wpmTrend: number;
  strongestPillar: string | null;
  improvementAreas: string[];
  progressOverTime: Array<{ date: string; accuracy: number; wpm: number }>;
}

interface InsightsOverviewProps {
  studentId: string;
}

export function InsightsOverview({ studentId }: InsightsOverviewProps) {
  const [insights, setInsights] = useState<InsightMetrics | null>(null);
  const [loading, setLoading] = useState(true);
  const [finalizedCount, setFinalizedCount] = useState(0);
  const [studentName, setStudentName] = useState<string>('');

  useEffect(() => {
    loadInsights();
    loadStudent();
  }, [studentId]);

  const loadStudent = async () => {
    try {
      const { data } = await supabase
        .from('students')
        .select('first_name, last_name')
        .eq('id', studentId)
        .single();
      
      if (data) {
        setStudentName(`${data.first_name} ${data.last_name}`);
      }
    } catch (error) {
      console.error('Error loading student:', error);
    }
  };

  const loadInsights = async () => {
    setLoading(true);
    try {
      // First, get count of finalized assignments
      const { data: assignmentCount, error: countError } = await supabase
        .from('assignments')
        .select('id', { count: 'exact', head: true })
        .eq('student_id', studentId)
        .eq('is_finalized', true);

      const count = assignmentCount?.length || 0;
      setFinalizedCount(count);

      if (count < 5) {
        setInsights(null);
        setLoading(false);
        return;
      }

      // Get assignments with metrics
      const { data: metricsData, error: metricsError } = await supabase
        .from('assignment_metrics')
        .select(`
          *,
          assignment:assignments!inner(
            id,
            created_at,
            student_id,
            is_finalized
          )
        `)
        .eq('assignment.student_id', studentId)
        .eq('assignment.is_finalized', true)
        .order('assignment.created_at', { ascending: true });

      if (metricsError) throw metricsError;

      const metrics = metricsData || [];
      
      if (metrics.length < 5) {
        setInsights(null);
        setLoading(false);
        return;
      }

      // Calculate insights
      const accuracyValues = metrics
        .map(m => m.accuracy_percentage)
        .filter(Boolean) as number[];
      
      const wpmValues = metrics
        .map(m => m.words_per_minute)
        .filter(Boolean) as number[];

      const averageAccuracy = accuracyValues.length > 0 
        ? accuracyValues.reduce((a, b) => a + b, 0) / accuracyValues.length 
        : 0;

      const averageWPM = wpmValues.length > 0 
        ? wpmValues.reduce((a, b) => a + b, 0) / wpmValues.length 
        : 0;

      // Calculate trends (last 3 vs first 3 assignments)
      const recentAccuracy = accuracyValues.slice(-3);
      const earlyAccuracy = accuracyValues.slice(0, 3);
      const accuracyTrend = recentAccuracy.length > 0 && earlyAccuracy.length > 0
        ? ((recentAccuracy.reduce((a, b) => a + b, 0) / recentAccuracy.length) - 
           (earlyAccuracy.reduce((a, b) => a + b, 0) / earlyAccuracy.length))
        : 0;

      const recentWPM = wpmValues.slice(-3);
      const earlyWPM = wpmValues.slice(0, 3);
      const wpmTrend = recentWPM.length > 0 && earlyWPM.length > 0
        ? ((recentWPM.reduce((a, b) => a + b, 0) / recentWPM.length) - 
           (earlyWPM.reduce((a, b) => a + b, 0) / earlyWPM.length))
        : 0;

      // Analyze pillar performance
      const pillarPerformance = new Map<string, number[]>();
      metrics.forEach(metric => {
        if (metric.pillar_tags && Array.isArray(metric.pillar_tags)) {
          metric.pillar_tags.forEach(pillar => {
            if (!pillarPerformance.has(pillar)) {
              pillarPerformance.set(pillar, []);
            }
            if (metric.accuracy_percentage) {
              pillarPerformance.get(pillar)!.push(metric.accuracy_percentage);
            }
          });
        }
      });

      let strongestPillar = null;
      let highestAvg = 0;
      let improvementAreas: string[] = [];

      for (const [pillar, scores] of pillarPerformance) {
        const avg = scores.reduce((a, b) => a + b, 0) / scores.length;
        if (avg > highestAvg) {
          highestAvg = avg;
          strongestPillar = pillar;
        }
        if (avg < 75) { // Below 75% accuracy needs improvement
          improvementAreas.push(pillar);
        }
      }

      // Generate progress over time data
      const progressOverTime = metrics.map((metric, index) => ({
        date: format(new Date((metric.assignment as any).created_at), "MMM d"),
        accuracy: metric.accuracy_percentage || 0,
        wpm: metric.words_per_minute || 0
      }));

      setInsights({
        totalFinalizedAssignments: metrics.length,
        averageAccuracy,
        averageWPM,
        accuracyTrend,
        wpmTrend,
        strongestPillar,
        improvementAreas,
        progressOverTime
      });

    } catch (error) {
      console.error('Error loading insights:', error);
    } finally {
      setLoading(false);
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

  // Always show the InsightsGenerator - it will handle the unlock logic internally
  return (
    <div className="space-y-6">
      {/* Quick Stats (if available) */}
      {insights && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <BarChart3 className="h-5 w-5" />
              Performance Overview
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div className="text-center">
                <div className="text-3xl font-bold text-primary">{insights.totalFinalizedAssignments}</div>
                <div className="text-sm text-muted-foreground">Completed Assessments</div>
              </div>
              <div className="text-center">
                <div className="text-3xl font-bold text-green-600">{insights.averageAccuracy.toFixed(1)}%</div>
                <div className="text-sm text-muted-foreground">Average Accuracy</div>
              </div>
              <div className="text-center">
                <div className="text-3xl font-bold text-blue-600">{insights.averageWPM.toFixed(0)}</div>
                <div className="text-sm text-muted-foreground">Average WPM</div>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Main Insights Generator */}
      <InsightsGenerator 
        studentId={studentId} 
        studentName={studentName}
      />
    </div>
  );
}