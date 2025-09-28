import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { 
  CalendarIcon, 
  Sparkles, 
  Download, 
  FileText, 
  BarChart3, 
  Target, 
  TrendingUp,
  AlertTriangle,
  ExternalLink,
  Loader2
} from "lucide-react";
import { format, subDays } from "date-fns";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { useNotifications } from "@/hooks/useNotifications";
import { cn } from "@/lib/utils";

interface GeneratedInsight {
  id: string;
  generation_mode: string;
  date_range_start?: string;
  date_range_end?: string;
  goal_pillar_filter?: string;
  summary_text: string;
  strengths: any; // JSONB from database
  progress_notes: string;
  improvement_areas: any; // JSONB from database  
  source_assignment_ids: string[];
  created_at: string;
}

interface Assignment {
  id: string;
  title: string;
  created_at: string;
  question_set: {
    goal_emphasis?: string;
    pillar_emphasis?: string;
  };
}

interface InsightsGeneratorProps {
  studentId: string;
  studentName: string;
}

export function InsightsGenerator({ studentId, studentName }: InsightsGeneratorProps) {
  const [mode, setMode] = useState<'last_5' | 'date_range'>('last_5');
  const [dateFrom, setDateFrom] = useState<Date>();
  const [dateTo, setDateTo] = useState<Date>();
  const [goalPillarFilter, setGoalPillarFilter] = useState<string>();
  const [availableFilters, setAvailableFilters] = useState<string[]>([]);
  const [generating, setGenerating] = useState(false);
  const [historicalInsights, setHistoricalInsights] = useState<GeneratedInsight[]>([]);
  const [currentInsight, setCurrentInsight] = useState<GeneratedInsight | null>(null);
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [overlappingWarning, setOverlappingWarning] = useState<string | null>(null);
  const { toast } = useToast();
  const notifications = useNotifications();

  useEffect(() => {
    loadHistoricalInsights();
    loadAssignments();
  }, [studentId]);

  useEffect(() => {
    checkForOverlaps();
  }, [dateFrom, dateTo, historicalInsights, mode]);

  const loadHistoricalInsights = async () => {
    try {
      const { data, error } = await supabase
        .from('insights')
        .select('*')
        .eq('student_id', studentId)
        .order('created_at', { ascending: false });

      if (error) throw error;
      setHistoricalInsights((data || []).map(insight => ({
        ...insight,
        strengths: Array.isArray(insight.strengths) ? insight.strengths : [],
        improvement_areas: Array.isArray(insight.improvement_areas) ? insight.improvement_areas : []
      })));
    } catch (error) {
      console.error('Error loading insights:', error);
    }
  };

  const loadAssignments = async () => {
    try {
      const { data, error } = await supabase
        .from('assignments')
        .select(`
          id,
          title,
          created_at,
          question_set:question_sets(goal_emphasis, pillar_emphasis)
        `)
        .eq('student_id', studentId)
        .eq('is_finalized', true)
        .order('created_at', { ascending: false });

      if (error) throw error;
      
      setAssignments(data || []);

      // Extract unique goal/pillar combinations for filters
      const filters = new Set<string>();
      (data || []).forEach(assignment => {
        if (assignment.question_set?.goal_emphasis) {
          filters.add(assignment.question_set.goal_emphasis);
        }
        if (assignment.question_set?.pillar_emphasis) {
          filters.add(assignment.question_set.pillar_emphasis);
        }
      });
      setAvailableFilters(Array.from(filters));
    } catch (error) {
      console.error('Error loading assignments:', error);
    }
  };

  const checkForOverlaps = () => {
    if (mode === 'date_range' && dateFrom && dateTo) {
      const overlapping = historicalInsights.find(insight => {
        if (insight.generation_mode === 'date_range' && 
            insight.date_range_start && insight.date_range_end) {
          
          const existingStart = new Date(insight.date_range_start);
          const existingEnd = new Date(insight.date_range_end);
          
          return (dateFrom <= existingEnd && dateTo >= existingStart);
        }
        return false;
      });

      if (overlapping) {
        setOverlappingWarning(
          `This date range overlaps with existing insight from ${format(new Date(overlapping.created_at), "MMM d, yyyy")}`
        );
      } else {
        setOverlappingWarning(null);
      }
    } else {
      setOverlappingWarning(null);
    }
  };

  const generateInsights = async () => {
    setGenerating(true);
    try {
      // Get current user
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        toast({
          title: "Authentication Error",
          description: "You must be logged in to generate insights.",
          variant: "destructive",
        });
        return;
      }

      let sourceAssignments: Assignment[] = [];
      
      if (mode === 'last_5') {
        // Get last 5 assignments with same goal/pillar if filter applied
        let filteredAssignments = assignments;
        if (goalPillarFilter) {
          filteredAssignments = assignments.filter(a => 
            a.question_set?.goal_emphasis === goalPillarFilter ||
            a.question_set?.pillar_emphasis === goalPillarFilter
          );
        }
        sourceAssignments = filteredAssignments.slice(0, 5);
      } else {
        // Get assignments within date range
        sourceAssignments = assignments.filter(a => {
          const assignmentDate = new Date(a.created_at);
          return dateFrom && dateTo && 
                 assignmentDate >= dateFrom && 
                 assignmentDate <= dateTo;
        });
      }

      if (sourceAssignments.length < 2) {
        toast({
          title: "Insufficient Data",
          description: "Need at least 2 finalized assignments to generate insights.",
          variant: "destructive",
        });
        return;
      }

      // Call edge function to generate insights using Gemini
      const { data, error } = await supabase.functions.invoke('generate_insights', {
        body: {
          studentId,
          studentName,
          generationMode: mode,
          dateRangeStart: dateFrom?.toISOString(),
          dateRangeEnd: dateTo?.toISOString(),
          goalPillarFilter,
          sourceAssignmentIds: sourceAssignments.map(a => a.id)
        }
      });

      if (error) throw error;

      const { data: savedInsight, error: saveError } = await supabase
        .from('insights')
        .insert([{
          student_id: studentId,
          generation_mode: mode === 'last_5' ? 'last_5_assignments' : 'date_range',
          date_range_start: mode === 'date_range' ? dateFrom?.toISOString() : null,
          date_range_end: mode === 'date_range' ? dateTo?.toISOString() : null,
          goal_pillar_filter: goalPillarFilter,
          summary_text: data.summary,
          strengths: data.strengths,
          progress_notes: data.progress,
          improvement_areas: data.improvementAreas,
          source_assignment_ids: sourceAssignments.map(a => a.id),
          generated_by: user.id
        }] as any)
        .select()
        .single();

      if (saveError) throw saveError;

      const processedInsight = {
        ...savedInsight,
        strengths: Array.isArray(savedInsight.strengths) ? savedInsight.strengths : [],
        improvement_areas: Array.isArray(savedInsight.improvement_areas) ? savedInsight.improvement_areas : []
      };

      setCurrentInsight(processedInsight);
      await loadHistoricalInsights();

      toast({
        title: "Insights Generated",
        description: "Comprehensive insights have been generated and saved.",
      });

      // Show success notification
      notifications.notifyInsightReady(
        mode === 'last_5' ? 'Last 5 Assignments' : 'Date Range', 
        studentName
      );

    } catch (error) {
      console.error('Error generating insights:', error);
      toast({
        title: "Error",
        description: "Failed to generate insights. Please try again.",
        variant: "destructive",
      });
    } finally {
      setGenerating(false);
    }
  };

  const exportToPDF = () => {
    if (!currentInsight) return;
    
    // In a real implementation, you'd use a library like jsPDF
    const content = `
Student Insights Report - ${studentName}
Generated: ${format(new Date(currentInsight.created_at), "PPP")}

SUMMARY:
${currentInsight.summary_text}

STRENGTHS:
${currentInsight.strengths.join('\n• ')}

PROGRESS:
${currentInsight.progress_notes}

AREAS FOR IMPROVEMENT:
${currentInsight.improvement_areas.join('\n• ')}
    `;
    
    const blob = new Blob([content], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `insights-${studentName}-${format(new Date(), 'yyyy-MM-dd')}.txt`;
    link.click();
  };

  const exportToCSV = () => {
    if (!currentInsight) return;
    
    const csvContent = [
      ['Field', 'Content'],
      ['Student', studentName],
      ['Generated', format(new Date(currentInsight.created_at), "PPP")],
      ['Summary', currentInsight.summary_text],
      ['Strengths', (currentInsight.strengths as string[]).join('; ')],
      ['Progress', currentInsight.progress_notes],
      ['Improvement Areas', (currentInsight.improvement_areas as string[]).join('; ')],
    ].map(row => row.map(cell => `"${cell}"`).join(',')).join('\n');
    
    const blob = new Blob([csvContent], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `insights-${studentName}-${format(new Date(), 'yyyy-MM-dd')}.csv`;
    link.click();
  };

  const getAssignmentById = (id: string) => {
    return assignments.find(a => a.id === id);
  };

  return (
    <div className="space-y-6">
      {/* Historical Insights */}
      {historicalInsights.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Previously Generated Insights</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              {historicalInsights.slice(0, 3).map(insight => (
                <div 
                  key={insight.id} 
                  className="flex items-center justify-between p-3 bg-muted rounded-md cursor-pointer hover:bg-muted/80"
                  onClick={() => setCurrentInsight(insight)}
                >
                  <div className="space-y-1">
                    <div className="text-sm font-medium">
                      {insight.generation_mode === 'last_5_assignments' ? 'Last 5 Assignments' : 'Date Range'}
                      {insight.goal_pillar_filter && ` (${insight.goal_pillar_filter})`}
                    </div>
                    <div className="text-xs text-muted-foreground">
                      Generated {format(new Date(insight.created_at), "MMM d, yyyy 'at' h:mm a")}
                    </div>
                  </div>
                  <Button variant="ghost" size="sm">
                    <ExternalLink className="h-4 w-4" />
                  </Button>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Generation Interface */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Sparkles className="h-5 w-5" />
            Generate New Insights
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-6">
          <Tabs value={mode} onValueChange={(value) => setMode(value as any)}>
            <TabsList className="grid w-full grid-cols-2">
              <TabsTrigger value="last_5">Last 5 Assignments</TabsTrigger>
              <TabsTrigger value="date_range">Custom Date Range</TabsTrigger>
            </TabsList>

            <TabsContent value="last_5" className="space-y-4">
              <div className="space-y-2">
                <label className="text-sm font-medium">Filter by Goal/Pillar (Optional)</label>
                <Select value={goalPillarFilter} onValueChange={setGoalPillarFilter}>
                  <SelectTrigger>
                    <SelectValue placeholder="All assignments" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="">All assignments</SelectItem>
                    {availableFilters.map(filter => (
                      <SelectItem key={filter} value={filter}>{filter}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </TabsContent>

            <TabsContent value="date_range" className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <label className="text-sm font-medium">From Date</label>
                  <Popover>
                    <PopoverTrigger asChild>
                      <Button
                        variant="outline"
                        className={cn(
                          "justify-start text-left font-normal",
                          !dateFrom && "text-muted-foreground"
                        )}
                      >
                        <CalendarIcon className="mr-2 h-4 w-4" />
                        {dateFrom ? format(dateFrom, "PPP") : "Select start date"}
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent className="w-auto p-0" align="start">
                      <Calendar
                        mode="single"
                        selected={dateFrom}
                        onSelect={setDateFrom}
                        disabled={(date) => date > new Date()}
                        className="pointer-events-auto"
                      />
                    </PopoverContent>
                  </Popover>
                </div>

                <div className="space-y-2">
                  <label className="text-sm font-medium">To Date</label>
                  <Popover>
                    <PopoverTrigger asChild>
                      <Button
                        variant="outline"
                        className={cn(
                          "justify-start text-left font-normal",
                          !dateTo && "text-muted-foreground"
                        )}
                      >
                        <CalendarIcon className="mr-2 h-4 w-4" />
                        {dateTo ? format(dateTo, "PPP") : "Select end date"}
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent className="w-auto p-0" align="start">
                      <Calendar
                        mode="single"
                        selected={dateTo}
                        onSelect={setDateTo}
                        disabled={(date) => date > new Date() || (dateFrom && date < dateFrom)}
                        className="pointer-events-auto"
                      />
                    </PopoverContent>
                  </Popover>
                </div>
              </div>

              {overlappingWarning && (
                <Alert>
                  <AlertTriangle className="h-4 w-4" />
                  <AlertDescription>{overlappingWarning}</AlertDescription>
                </Alert>
              )}
            </TabsContent>
          </Tabs>

          <Button 
            onClick={generateInsights}
            disabled={generating || (mode === 'date_range' && (!dateFrom || !dateTo))}
            className="w-full"
          >
            {generating ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Generating Insights...
              </>
            ) : (
              <>
                <Sparkles className="mr-2 h-4 w-4" />
                Generate Insights
              </>
            )}
          </Button>
        </CardContent>
      </Card>

      {/* Generated Insight Display */}
      {currentInsight && (
        <div className="space-y-6">
          {/* Export Buttons */}
          <div className="flex gap-2">
            <Button variant="outline" onClick={exportToPDF}>
              <FileText className="mr-2 h-4 w-4" />
              Export PDF
            </Button>
            <Button variant="outline" onClick={exportToCSV}>
              <Download className="mr-2 h-4 w-4" />
              Export CSV
            </Button>
          </div>

          {/* Summary */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Executive Summary</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-sm leading-relaxed">{currentInsight.summary_text}</p>
            </CardContent>
          </Card>

          {/* Strengths, Progress, Improvements */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <Card>
              <CardHeader>
                <CardTitle className="text-base flex items-center gap-2">
                  <Target className="h-4 w-4 text-green-600" />
                  Strengths
                </CardTitle>
              </CardHeader>
              <CardContent>
                <ul className="space-y-2">
                  {(currentInsight.strengths as string[]).map((strength, index) => (
                    <li key={index} className="text-sm flex items-start gap-2">
                      <span className="text-green-600 mt-1">•</span>
                      {strength}
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-base flex items-center gap-2">
                  <TrendingUp className="h-4 w-4 text-blue-600" />
                  Progress Notes
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-sm leading-relaxed">{currentInsight.progress_notes}</p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-base flex items-center gap-2">
                  <BarChart3 className="h-4 w-4 text-orange-600" />
                  Areas for Improvement
                </CardTitle>
              </CardHeader>
              <CardContent>
                <ul className="space-y-2">
                  {(currentInsight.improvement_areas as string[]).map((area, index) => (
                    <li key={index} className="text-sm flex items-start gap-2">
                      <span className="text-orange-600 mt-1">•</span>
                      {area}
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          </div>

          {/* Source Assignments */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Source Assignments</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex flex-wrap gap-2">
                {currentInsight.source_assignment_ids.map(assignmentId => {
                  const assignment = getAssignmentById(assignmentId);
                  return assignment ? (
                    <Badge key={assignmentId} variant="secondary" className="cursor-pointer">
                      {assignment.title}
                    </Badge>
                  ) : null;
                })}
              </div>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}