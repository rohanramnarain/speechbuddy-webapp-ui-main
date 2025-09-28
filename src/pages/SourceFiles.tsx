import { useState, useEffect } from 'react';
import { format } from 'date-fns';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from '@/components/ui/alert-dialog';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { 
  Plus, 
  Search, 
  Grid3X3, 
  List, 
  Eye, 
  Sparkles, 
  Edit, 
  Trash2, 
  ExternalLink,
  FileText,
  User,
  Calendar
} from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { QuestionGenerator } from '@/components/student/QuestionGenerator';

interface SourceFile {
  id: string;
  title: string;
  content: string;
  source_url?: string;
  created_by: string;
  created_at: string;
  updated_at: string;
  creator_name?: string;
}

type ViewMode = 'grid' | 'table';

const sourceFileSchema = z.object({
  title: z.string().min(1, 'Title is required').max(100, 'Title must be less than 100 characters'),
  content: z.string().min(1, 'Content is required'),
  source_url: z.string().url('Must be a valid URL').optional().or(z.literal('')),
});

type SourceFileFormData = z.infer<typeof sourceFileSchema>;

const renameSchema = z.object({
  title: z.string().min(1, 'Title is required').max(100, 'Title must be less than 100 characters'),
});

type RenameFormData = z.infer<typeof renameSchema>;

export default function SourceFiles() {
  const { profile, userRole } = useAuth();
  const { toast } = useToast();
  const [sourceFiles, setSourceFiles] = useState<SourceFile[]>([]);
  const [filteredFiles, setFilteredFiles] = useState<SourceFile[]>([]);
  const [viewMode, setViewMode] = useState<ViewMode>('grid');
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [isDetailModalOpen, setIsDetailModalOpen] = useState(false);
  const [isRenameModalOpen, setIsRenameModalOpen] = useState(false);
  const [isQuestionGeneratorOpen, setIsQuestionGeneratorOpen] = useState(false);
  const [selectedFile, setSelectedFile] = useState<SourceFile | null>(null);
  const [renameFile, setRenameFile] = useState<SourceFile | null>(null);
  const [questionGenFile, setQuestionGenFile] = useState<SourceFile | null>(null);

  const createForm = useForm<SourceFileFormData>({
    resolver: zodResolver(sourceFileSchema),
    defaultValues: {
      title: '',
      content: '',
      source_url: '',
    },
  });

  const renameForm = useForm<RenameFormData>({
    resolver: zodResolver(renameSchema),
    defaultValues: {
      title: '',
    },
  });

  useEffect(() => {
    loadSourceFiles();
  }, []);

  useEffect(() => {
    filterFiles();
  }, [sourceFiles, searchQuery]);

  const loadSourceFiles = async () => {
    try {
      // First get the source files
      const { data: filesData, error: filesError } = await supabase
        .from('source_files')
        .select('*')
        .order('updated_at', { ascending: false });

      if (filesError) throw filesError;

      // Then get the creator names for each file
      const filesWithCreators = await Promise.all(
        (filesData || []).map(async (file) => {
          const { data: profileData } = await supabase
            .from('profiles')
            .select('name')
            .eq('user_id', file.created_by)
            .single();

          return {
            ...file,
            creator_name: profileData?.name || 'Unknown',
          };
        })
      );

      setSourceFiles(filesWithCreators);
    } catch (error) {
      toast({
        title: "Error loading source files",
        description: "Could not load source files.",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const filterFiles = () => {
    if (!searchQuery.trim()) {
      setFilteredFiles(sourceFiles);
      return;
    }

    const query = searchQuery.toLowerCase();
    const filtered = sourceFiles.filter(
      file =>
        file.title.toLowerCase().includes(query) ||
        file.content.toLowerCase().includes(query)
    );
    setFilteredFiles(filtered);
  };

  const handleCreateSubmit = async (data: SourceFileFormData) => {
    try {
      const { error } = await supabase
        .from('source_files')
        .insert({
          title: data.title,
          content: data.content,
          source_url: data.source_url || null,
          created_by: profile?.user_id || '',
        });

      if (error) throw error;

      toast({
        title: "Source file created",
        description: "Your source file has been created successfully.",
      });

      createForm.reset();
      setIsCreateModalOpen(false);
      loadSourceFiles();
    } catch (error) {
      toast({
        title: "Error creating source file",
        description: "Could not create source file.",
        variant: "destructive",
      });
    }
  };

  const handleRenameSubmit = async (data: RenameFormData) => {
    if (!renameFile) return;

    try {
      const { error } = await supabase
        .from('source_files')
        .update({ title: data.title })
        .eq('id', renameFile.id);

      if (error) throw error;

      toast({
        title: "Source file renamed",
        description: "Source file has been renamed successfully.",
      });

      setIsRenameModalOpen(false);
      setRenameFile(null);
      renameForm.reset();
      loadSourceFiles();
    } catch (error) {
      toast({
        title: "Error renaming source file",
        description: "Could not rename source file.",
        variant: "destructive",
      });
    }
  };

  const handleDelete = async (file: SourceFile) => {
    try {
      const { error } = await supabase
        .from('source_files')
        .delete()
        .eq('id', file.id);

      if (error) throw error;

      toast({
        title: "Source file deleted",
        description: "Source file has been deleted successfully.",
      });

      loadSourceFiles();
    } catch (error) {
      toast({
        title: "Error deleting source file",
        description: "Could not delete source file.",
        variant: "destructive",
      });
    }
  };

  const handleGenerateQuestions = (file: SourceFile) => {
    setQuestionGenFile(file);
    setIsQuestionGeneratorOpen(true);
  };

  const openDetailModal = (file: SourceFile) => {
    setSelectedFile(file);
    setIsDetailModalOpen(true);
  };

  const openRenameModal = (file: SourceFile) => {
    setRenameFile(file);
    renameForm.setValue('title', file.title);
    setIsRenameModalOpen(true);
  };

  const canCreateFiles = userRole?.role === 'SLP' || userRole?.role === 'ADMIN';
  const canDeleteFiles = userRole?.role === 'ADMIN';

  if (loading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
      </div>
    );
  }

  const renderGridView = () => (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
      {filteredFiles.map((file) => (
        <Card key={file.id} className="hover:shadow-lg transition-shadow">
          <CardHeader className="pb-3">
            <div className="flex items-start justify-between">
              <CardTitle className="text-lg line-clamp-2">{file.title}</CardTitle>
              <div className="flex items-center space-x-1 ml-2">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => openDetailModal(file)}
                >
                  <Eye className="w-4 h-4" />
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => handleGenerateQuestions(file)}
                >
                  <Sparkles className="w-4 h-4" />
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => openRenameModal(file)}
                >
                  <Edit className="w-4 h-4" />
                </Button>
                {(canDeleteFiles || file.created_by === profile?.user_id) && (
                  <AlertDialog>
                    <AlertDialogTrigger asChild>
                      <Button variant="ghost" size="sm">
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    </AlertDialogTrigger>
                    <AlertDialogContent>
                      <AlertDialogHeader>
                        <AlertDialogTitle>Delete Source File</AlertDialogTitle>
                        <AlertDialogDescription>
                          Are you sure you want to delete "{file.title}"? This action cannot be undone.
                        </AlertDialogDescription>
                      </AlertDialogHeader>
                      <AlertDialogFooter>
                        <AlertDialogCancel>Cancel</AlertDialogCancel>
                        <AlertDialogAction onClick={() => handleDelete(file)}>
                          Delete
                        </AlertDialogAction>
                      </AlertDialogFooter>
                    </AlertDialogContent>
                  </AlertDialog>
                )}
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              <div className="text-sm text-muted-foreground line-clamp-3">
                {file.content.substring(0, 150)}...
              </div>
              
              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <div className="flex items-center space-x-1">
                  <User className="w-3 h-3" />
                  <span>{file.creator_name}</span>
                </div>
                <div className="flex items-center space-x-1">
                  <Calendar className="w-3 h-3" />
                  <span>{format(new Date(file.updated_at), 'MMM d, yyyy')}</span>
                </div>
              </div>

              {file.source_url && (
                <div className="flex items-center space-x-2">
                  <ExternalLink className="w-3 h-3 text-muted-foreground" />
                  <a
                    href={file.source_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-xs text-primary hover:underline truncate"
                  >
                    {file.source_url}
                  </a>
                </div>
              )}
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  );

  const renderTableView = () => (
    <Card>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Title</TableHead>
            <TableHead>Owner</TableHead>
            <TableHead>Created</TableHead>
            <TableHead>Updated</TableHead>
            <TableHead className="text-right">Actions</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {filteredFiles.map((file) => (
            <TableRow key={file.id}>
              <TableCell className="max-w-[300px]">
                <div className="flex items-center space-x-2">
                  <FileText className="w-4 h-4 text-muted-foreground" />
                  <div>
                    <div className="font-medium truncate">{file.title}</div>
                    {file.source_url && (
                      <a
                        href={file.source_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-xs text-primary hover:underline"
                      >
                        Source Link
                      </a>
                    )}
                  </div>
                </div>
              </TableCell>
              <TableCell>{file.creator_name}</TableCell>
              <TableCell>{format(new Date(file.created_at), 'MMM d, yyyy')}</TableCell>
              <TableCell>{format(new Date(file.updated_at), 'MMM d, yyyy')}</TableCell>
              <TableCell className="text-right">
                <div className="flex items-center justify-end space-x-1">
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => openDetailModal(file)}
                  >
                    <Eye className="w-4 h-4" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => handleGenerateQuestions(file)}
                  >
                    <Sparkles className="w-4 h-4" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => openRenameModal(file)}
                  >
                    <Edit className="w-4 h-4" />
                  </Button>
                  {(canDeleteFiles || file.created_by === profile?.user_id) && (
                    <AlertDialog>
                      <AlertDialogTrigger asChild>
                        <Button variant="ghost" size="sm">
                          <Trash2 className="w-4 h-4" />
                        </Button>
                      </AlertDialogTrigger>
                      <AlertDialogContent>
                        <AlertDialogHeader>
                          <AlertDialogTitle>Delete Source File</AlertDialogTitle>
                          <AlertDialogDescription>
                            Are you sure you want to delete "{file.title}"? This action cannot be undone.
                          </AlertDialogDescription>
                        </AlertDialogHeader>
                        <AlertDialogFooter>
                          <AlertDialogCancel>Cancel</AlertDialogCancel>
                          <AlertDialogAction onClick={() => handleDelete(file)}>
                            Delete
                          </AlertDialogAction>
                        </AlertDialogFooter>
                      </AlertDialogContent>
                    </AlertDialog>
                  )}
                </div>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </Card>
  );

  return (
    <div className="min-h-screen bg-background">
      <div className="max-w-7xl mx-auto p-6">
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-center justify-between mb-6">
          <div>
            <h1 className="text-3xl font-bold text-foreground">Source Files</h1>
            <p className="text-muted-foreground mt-1">
              Manage therapy materials and resources
            </p>
          </div>
          {canCreateFiles && (
            <Dialog open={isCreateModalOpen} onOpenChange={setIsCreateModalOpen}>
              <DialogTrigger asChild>
                <Button className="btn-primary">
                  <Plus className="w-4 h-4 mr-2" />
                  New Source File
                </Button>
              </DialogTrigger>
              <DialogContent className="sm:max-w-[600px]">
                <DialogHeader>
                  <DialogTitle>Create New Source File</DialogTitle>
                </DialogHeader>
                <Form {...createForm}>
                  <form onSubmit={createForm.handleSubmit(handleCreateSubmit)} className="space-y-4">
                    <FormField
                      control={createForm.control}
                      name="title"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Title</FormLabel>
                          <FormControl>
                            <Input placeholder="Enter title..." {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    
                    <FormField
                      control={createForm.control}
                      name="source_url"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Source URL (Optional)</FormLabel>
                          <FormControl>
                            <Input placeholder="https://example.com" {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    <FormField
                      control={createForm.control}
                      name="content"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Content</FormLabel>
                          <FormControl>
                            <Textarea
                              placeholder="Paste your content here..."
                              className="min-h-[200px]"
                              {...field}
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    <div className="flex justify-end space-x-2">
                      <Button
                        type="button"
                        variant="outline"
                        onClick={() => setIsCreateModalOpen(false)}
                      >
                        Cancel
                      </Button>
                      <Button type="submit" className="btn-primary">
                        Create Source File
                      </Button>
                    </div>
                  </form>
                </Form>
              </DialogContent>
            </Dialog>
          )}
        </div>

        {/* Search and View Toggle */}
        <div className="flex flex-col md:flex-row md:items-center justify-between mb-6 space-y-4 md:space-y-0">
          <div className="relative flex-1 max-w-md">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-muted-foreground w-4 h-4" />
            <Input
              placeholder="Search files by title or content..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-10"
            />
          </div>
          
          <div className="flex items-center space-x-2">
            <Button
              variant={viewMode === 'grid' ? 'default' : 'outline'}
              size="sm"
              onClick={() => setViewMode('grid')}
            >
              <Grid3X3 className="w-4 h-4" />
            </Button>
            <Button
              variant={viewMode === 'table' ? 'default' : 'outline'}
              size="sm"
              onClick={() => setViewMode('table')}
            >
              <List className="w-4 h-4" />
            </Button>
          </div>
        </div>

        {/* Content */}
        {filteredFiles.length === 0 ? (
          <div className="text-center py-12">
            <FileText className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
            <h3 className="text-lg font-medium text-foreground mb-2">
              {sourceFiles.length === 0 ? 'No Source Files Yet' : 'No Results Found'}
            </h3>
            <p className="text-muted-foreground mb-4">
              {sourceFiles.length === 0 
                ? 'Create your first source file to get started.'
                : 'Try adjusting your search query.'
              }
            </p>
            {canCreateFiles && sourceFiles.length === 0 && (
              <Button onClick={() => setIsCreateModalOpen(true)} className="btn-primary">
                <Plus className="w-4 h-4 mr-2" />
                Create First Source File
              </Button>
            )}
          </div>
        ) : (
          viewMode === 'grid' ? renderGridView() : renderTableView()
        )}

        {/* Detail Modal */}
        <Dialog open={isDetailModalOpen} onOpenChange={setIsDetailModalOpen}>
          <DialogContent className="sm:max-w-[800px] max-h-[80vh]">
            <DialogHeader>
              <DialogTitle>{selectedFile?.title}</DialogTitle>
            </DialogHeader>
            {selectedFile && (
              <div className="space-y-4">
                <div className="flex items-center justify-between text-sm text-muted-foreground">
                  <div className="flex items-center space-x-4">
                    <span>By {selectedFile.creator_name}</span>
                    <span>Created {format(new Date(selectedFile.created_at), 'MMM d, yyyy')}</span>
                    <span>Updated {format(new Date(selectedFile.updated_at), 'MMM d, yyyy')}</span>
                  </div>
                  <Button
                    onClick={() => handleGenerateQuestions(selectedFile)}
                    className="btn-primary"
                  >
                    <Sparkles className="w-4 h-4 mr-2" />
                    Generate Questions
                  </Button>
                </div>
                
                {selectedFile.source_url && (
                  <div className="flex items-center space-x-2">
                    <ExternalLink className="w-4 h-4 text-muted-foreground" />
                    <a
                      href={selectedFile.source_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-primary hover:underline"
                    >
                      {selectedFile.source_url}
                    </a>
                  </div>
                )}
                
                <div className="bg-muted/50 rounded-lg p-4 max-h-[400px] overflow-y-auto">
                  <pre className="whitespace-pre-wrap text-sm">{selectedFile.content}</pre>
                </div>
              </div>
            )}
          </DialogContent>
        </Dialog>

        {/* Rename Modal */}
        <Dialog open={isRenameModalOpen} onOpenChange={setIsRenameModalOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Rename Source File</DialogTitle>
            </DialogHeader>
            <Form {...renameForm}>
              <form onSubmit={renameForm.handleSubmit(handleRenameSubmit)} className="space-y-4">
                <FormField
                  control={renameForm.control}
                  name="title"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Title</FormLabel>
                      <FormControl>
                        <Input placeholder="Enter new title..." {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <div className="flex justify-end space-x-2">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setIsRenameModalOpen(false)}
                  >
                    Cancel
                  </Button>
                  <Button type="submit">
                    Rename
                  </Button>
                </div>
              </form>
            </Form>
          </DialogContent>
        </Dialog>

        {/* Question Generator Modal */}
        <QuestionGenerator
          isOpen={isQuestionGeneratorOpen}
          onClose={() => setIsQuestionGeneratorOpen(false)}
          preselectedSourceFile={questionGenFile ? {
            id: questionGenFile.id,
            title: questionGenFile.title,
            content: questionGenFile.content
          } : undefined}
        />
      </div>
    </div>
  );
}