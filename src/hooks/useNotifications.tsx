import { useToast } from '@/hooks/use-toast';
import { CheckCircle, AlertTriangle, Info, Lightbulb, FileText, BarChart3 } from 'lucide-react';

export function useNotifications() {
  const { toast } = useToast();

  const notifyAssignmentCreated = (assignmentTitle: string, studentName: string) => {
    toast({
      title: "Assignment Created",
      description: `"${assignmentTitle}" has been created for ${studentName}`,
      duration: 5000,
    });
  };

  const notifyAssignmentCompleted = (assignmentTitle: string, studentName: string) => {
    toast({
      title: "Assignment Completed!",
      description: `${studentName} has completed "${assignmentTitle}"`,
      duration: 6000,
    });
  };

  const notifyUnlockRequested = (entityType: string, requestedBy: string) => {
    toast({
      title: "Unlock Requested",
      description: `${requestedBy} has requested to unlock ${entityType}`,
      variant: "default",
      duration: 7000,
    });
  };

  const notifyInsightReady = (insightType: string, studentName: string) => {
    toast({
      title: "New Insight Available",
      description: `${insightType} insight has been generated for ${studentName}`,
      duration: 6000,
    });
  };

  const notifyMetricsFinalized = (assignmentTitle: string, studentName: string) => {
    toast({
      title: "Metrics Finalized",
      description: `Performance metrics for "${assignmentTitle}" (${studentName}) have been finalized`,
      duration: 5000,
    });
  };

  const notifyNotesUpdated = (assignmentTitle: string, studentName: string) => {
    toast({
      title: "Notes Saved",
      description: `Notes for "${assignmentTitle}" (${studentName}) have been updated`,
      duration: 4000,
    });
  };

  const notifyError = (title: string, description: string) => {
    toast({
      title,
      description,
      variant: "destructive",
      duration: 8000,
    });
  };

  const notifySuccess = (title: string, description: string) => {
    toast({
      title,
      description,
      variant: "default",
      duration: 5000,
    });
  };

  const notifyInfo = (title: string, description: string) => {
    toast({
      title,
      description,
      variant: "default",
      duration: 4000,
    });
  };

  const notifyWarning = (title: string, description: string) => {
    toast({
      title,
      description,
      variant: "default", // We'll style this differently
      duration: 6000,
    });
  };

  return {
    notifyAssignmentCreated,
    notifyAssignmentCompleted,
    notifyUnlockRequested,
    notifyInsightReady,
    notifyMetricsFinalized,
    notifyNotesUpdated,
    notifyError,
    notifySuccess,
    notifyInfo,
    notifyWarning,
  };
}