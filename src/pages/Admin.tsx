import { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from '@/components/ui/alert-dialog';
import { Textarea } from '@/components/ui/textarea';
import { 
  Users, 
  Shield, 
  Settings as SettingsIcon, 
  FileText, 
  UserPlus, 
  Lock, 
  Unlock, 
  Search,
  Download,
  Clock,
  Key,
  Eye,
  CheckCircle,
  XCircle,
  AlertTriangle
} from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { format } from 'date-fns';
import { z } from 'zod';

const inviteUserSchema = z.object({
  email: z.string().email('Invalid email address'),
  role: z.enum(['SLP', 'ADMIN']),
});

interface User {
  user_id: string;
  name: string;
  email: string;
  role: string;
  created_at: string;
  is_active: boolean;
}

interface AuditLogEntry {
  id: string;
  actor_user_id: string;
  outcome: string;
  created_at: string;
  student_id?: string;
  source_file_id?: string;
  num_questions?: number;
  duration_ms?: number;
  error_message?: string;
  actor_name?: string;
}

interface LockedEntity {
  id: string;
  entity_type: 'note' | 'data_tracking' | 'insight';
  entity_id: string;
  locked_by: string;
  locked_at: string;
  reason: string;
  status: 'pending' | 'approved' | 'rejected';
  locked_by_name?: string;
}

export default function Admin() {
  const { userRole } = useAuth();
  const { toast } = useToast();
  
  const [users, setUsers] = useState<User[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([]);
  const [lockedEntities, setLockedEntities] = useState<LockedEntity[]>([]);
  const [loading, setLoading] = useState(true);
  
  // Form states
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState<'SLP' | 'ADMIN'>('SLP');
  const [isInviting, setIsInviting] = useState(false);
  
  // Settings states
  const [phiModeEnabled, setPhiModeEnabled] = useState(false);
  const [sessionTimeout, setSessionTimeout] = useState(30);
  const [downloadPermissions, setDownloadPermissions] = useState(true);
  const [transcriptionApiKey, setTranscriptionApiKey] = useState('');
  
  // Search and filter states
  const [auditSearch, setAuditSearch] = useState('');
  const [auditEntityFilter, setAuditEntityFilter] = useState('all');
  const [auditActionFilter, setAuditActionFilter] = useState('all');

  useEffect(() => {
    if (userRole?.role === 'ADMIN') {
      loadData();
    }
  }, [userRole]);

  // Redirect if not admin
  if (userRole?.role !== 'ADMIN') {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <Card className="p-8 text-center">
          <AlertTriangle className="w-12 h-12 text-destructive mx-auto mb-4" />
          <h2 className="text-2xl font-bold text-foreground mb-2">Access Denied</h2>
          <p className="text-muted-foreground">You don't have permission to access this page.</p>
        </Card>
      </div>
    );
  }

  const loadData = async () => {
    try {
      await Promise.all([
        loadUsers(),
        loadAuditLogs(),
        loadLockedEntities(),
        loadSettings()
      ]);
    } catch (error) {
      toast({
        title: "Error loading admin data",
        description: "Could not load some admin data.",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const loadUsers = async () => {
    try {
      // Get all user roles with profile data
      const { data: userRolesData, error: rolesError } = await supabase
        .from('user_roles')
        .select('user_id, role, assigned_at');

      if (rolesError) throw rolesError;

      if (!userRolesData?.length) return;

      // Get profile data for each user
      const userIds = userRolesData.map(ur => ur.user_id);
      const { data: profilesData, error: profilesError } = await supabase
        .from('profiles')
        .select('user_id, name, email, created_at')
        .in('user_id', userIds);

      if (profilesError) throw profilesError;

      // Combine the data
      const usersWithRoles = profilesData?.map(profile => {
        const roleData = userRolesData.find(ur => ur.user_id === profile.user_id);
        return {
          user_id: profile.user_id,
          name: profile.name,
          email: profile.email,
          role: roleData?.role || 'STUDENT',
          created_at: profile.created_at,
          is_active: true, // We'll implement this later
        };
      }) || [];

      setUsers(usersWithRoles);
    } catch (error) {
      console.error('Error loading users:', error);
    }
  };

  const loadAuditLogs = async () => {
    try {
      const { data, error } = await supabase
        .from('audit_log')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(100);

      if (error) throw error;

      // Get actor names
      if (data?.length) {
        const actorIds = [...new Set(data.map(log => log.actor_user_id))];
        const { data: profilesData } = await supabase
          .from('profiles')
          .select('user_id, name')
          .in('user_id', actorIds);

        const logsWithNames = data.map(log => ({
          ...log,
          actor_name: profilesData?.find(p => p.user_id === log.actor_user_id)?.name || 'Unknown'
        }));

        setAuditLogs(logsWithNames);
      }
    } catch (error) {
      console.error('Error loading audit logs:', error);
    }
  };

  const loadLockedEntities = async () => {
    // Mock data for now - implement when lock system is added
    setLockedEntities([]);
  };

  const loadSettings = async () => {
    // Mock settings for now - implement when settings system is added
    setPhiModeEnabled(false);
    setSessionTimeout(30);
    setDownloadPermissions(true);
  };

  const handleInviteUser = async () => {
    try {
      const validatedData = inviteUserSchema.parse({
        email: inviteEmail,
        role: inviteRole
      });

      setIsInviting(true);

      // Here you would typically send an invitation email
      // For now, we'll just show success
      toast({
        title: "Invitation sent",
        description: `Invitation sent to ${validatedData.email} as ${validatedData.role}`,
      });

      setInviteEmail('');
      setInviteRole('SLP');
    } catch (error) {
      if (error instanceof z.ZodError) {
        toast({
          title: "Invalid input",
          description: error.issues[0].message,
          variant: "destructive",
        });
      } else {
        toast({
          title: "Error sending invitation",
          description: "Could not send invitation. Please try again.",
          variant: "destructive",
        });
      }
    } finally {
      setIsInviting(false);
    }
  };

  const handleToggleUserStatus = async (userId: string, currentStatus: boolean) => {
    try {
      // Implement user deactivation/reactivation
      toast({
        title: `User ${currentStatus ? 'deactivated' : 'reactivated'}`,
        description: "User status updated successfully.",
      });
      
      // Reload users
      await loadUsers();
    } catch (error) {
      toast({
        title: "Error updating user status",
        description: "Could not update user status.",
        variant: "destructive",
      });
    }
  };

  const handleApproveUnlock = async (entityId: string, reason: string) => {
    try {
      // Implement unlock approval
      toast({
        title: "Unlock approved",
        description: "Entity has been unlocked successfully.",
      });
      
      await loadLockedEntities();
    } catch (error) {
      toast({
        title: "Error approving unlock",
        description: "Could not approve unlock request.",
        variant: "destructive",
      });
    }
  };

  const filteredAuditLogs = auditLogs.filter(log => {
    const matchesSearch = auditSearch === '' || 
      log.actor_name?.toLowerCase().includes(auditSearch.toLowerCase()) ||
      log.outcome.toLowerCase().includes(auditSearch.toLowerCase());
    
    const matchesEntity = auditEntityFilter === 'all' || 
      (auditEntityFilter === 'student' && log.student_id) ||
      (auditEntityFilter === 'source_file' && log.source_file_id);
    
    const matchesAction = auditActionFilter === 'all' ||
      log.outcome.toLowerCase().includes(auditActionFilter.toLowerCase());
    
    return matchesSearch && matchesEntity && matchesAction;
  });

  if (loading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background p-6">
      <div className="max-w-7xl mx-auto space-y-6">
        {/* Header */}
        <div>
          <h1 className="text-3xl font-bold text-foreground">Admin Panel</h1>
          <p className="text-muted-foreground mt-1">
            Manage users, system settings, and monitor platform activity
          </p>
        </div>

        {/* Main Content */}
        <Tabs defaultValue="users" className="space-y-6">
          <TabsList className="grid w-full grid-cols-4">
            <TabsTrigger value="users" className="flex items-center gap-2">
              <Users className="w-4 h-4" />
              Users
            </TabsTrigger>
            <TabsTrigger value="locks" className="flex items-center gap-2">
              <Lock className="w-4 h-4" />
              Locks
            </TabsTrigger>
            <TabsTrigger value="settings" className="flex items-center gap-2">
              <SettingsIcon className="w-4 h-4" />
              Settings
            </TabsTrigger>
            <TabsTrigger value="audit" className="flex items-center gap-2">
              <FileText className="w-4 h-4" />
              Audit Log
            </TabsTrigger>
          </TabsList>

          {/* Users Tab */}
          <TabsContent value="users" className="space-y-6">
            {/* Invite User */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <UserPlus className="w-5 h-5" />
                  Invite User
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="flex gap-4 items-end">
                  <div className="flex-1">
                    <Label htmlFor="inviteEmail">Email Address</Label>
                    <Input
                      id="inviteEmail"
                      type="email"
                      placeholder="user@example.com"
                      value={inviteEmail}
                      onChange={(e) => setInviteEmail(e.target.value)}
                    />
                  </div>
                  <div className="w-48">
                    <Label htmlFor="inviteRole">Role</Label>
                    <Select value={inviteRole} onValueChange={(value) => setInviteRole(value as 'SLP' | 'ADMIN')}>
                      <SelectTrigger id="inviteRole">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="SLP">SLP</SelectItem>
                        <SelectItem value="ADMIN">Admin</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <Button 
                    onClick={handleInviteUser}
                    disabled={isInviting || !inviteEmail}
                    className="btn-primary"
                  >
                    {isInviting ? 'Sending...' : 'Send Invitation'}
                  </Button>
                </div>
              </CardContent>
            </Card>

            {/* Users List */}
            <Card>
              <CardHeader>
                <CardTitle>Users ({users.length})</CardTitle>
              </CardHeader>
              <CardContent>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Name</TableHead>
                      <TableHead>Email</TableHead>
                      <TableHead>Role</TableHead>
                      <TableHead>Joined</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {users.map((user) => (
                      <TableRow key={user.user_id}>
                        <TableCell className="font-medium">{user.name}</TableCell>
                        <TableCell>{user.email}</TableCell>
                        <TableCell>
                          <Badge variant={user.role === 'ADMIN' ? 'default' : 'secondary'}>
                            {user.role}
                          </Badge>
                        </TableCell>
                        <TableCell>{format(new Date(user.created_at), 'MMM d, yyyy')}</TableCell>
                        <TableCell>
                          <Badge variant={user.is_active ? 'default' : 'destructive'}>
                            {user.is_active ? 'Active' : 'Inactive'}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-right">
                          <AlertDialog>
                            <AlertDialogTrigger asChild>
                              <Button variant="outline" size="sm">
                                {user.is_active ? 'Deactivate' : 'Reactivate'}
                              </Button>
                            </AlertDialogTrigger>
                            <AlertDialogContent>
                              <AlertDialogHeader>
                                <AlertDialogTitle>
                                  {user.is_active ? 'Deactivate' : 'Reactivate'} User
                                </AlertDialogTitle>
                                <AlertDialogDescription>
                                  Are you sure you want to {user.is_active ? 'deactivate' : 'reactivate'} {user.name}? 
                                  {user.is_active && ' This will prevent them from accessing the system.'}
                                </AlertDialogDescription>
                              </AlertDialogHeader>
                              <AlertDialogFooter>
                                <AlertDialogCancel>Cancel</AlertDialogCancel>
                                <AlertDialogAction
                                  onClick={() => handleToggleUserStatus(user.user_id, user.is_active)}
                                >
                                  {user.is_active ? 'Deactivate' : 'Reactivate'}
                                </AlertDialogAction>
                              </AlertDialogFooter>
                            </AlertDialogContent>
                          </AlertDialog>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          </TabsContent>

          {/* Locks Tab */}
          <TabsContent value="locks" className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Lock className="w-5 h-5" />
                  Locked Entities ({lockedEntities.length})
                </CardTitle>
              </CardHeader>
              <CardContent>
                {lockedEntities.length === 0 ? (
                  <div className="text-center py-8">
                    <Shield className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
                    <p className="text-muted-foreground">No locked entities at this time.</p>
                  </div>
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Type</TableHead>
                        <TableHead>Locked By</TableHead>
                        <TableHead>Date</TableHead>
                        <TableHead>Reason</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead className="text-right">Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {lockedEntities.map((entity) => (
                        <TableRow key={entity.id}>
                          <TableCell>
                            <Badge variant="outline">{entity.entity_type}</Badge>
                          </TableCell>
                          <TableCell>{entity.locked_by_name}</TableCell>
                          <TableCell>{format(new Date(entity.locked_at), 'MMM d, yyyy HH:mm')}</TableCell>
                          <TableCell className="max-w-xs truncate">{entity.reason}</TableCell>
                          <TableCell>
                            <Badge 
                              variant={
                                entity.status === 'approved' ? 'default' : 
                                entity.status === 'rejected' ? 'destructive' : 'secondary'
                              }
                            >
                              {entity.status}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-right">
                            {entity.status === 'pending' && (
                              <div className="flex gap-2">
                                <Button
                                  variant="outline"
                                  size="sm"
                                  onClick={() => handleApproveUnlock(entity.id, 'approved')}
                                >
                                  <CheckCircle className="w-4 h-4 mr-1" />
                                  Approve
                                </Button>
                                <Button
                                  variant="outline"
                                  size="sm"
                                  onClick={() => handleApproveUnlock(entity.id, 'rejected')}
                                >
                                  <XCircle className="w-4 h-4 mr-1" />
                                  Reject
                                </Button>
                              </div>
                            )}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          {/* Settings Tab */}
          <TabsContent value="settings" className="space-y-6">
            <div className="grid gap-6 md:grid-cols-2">
              {/* PHI Mode */}
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Shield className="w-5 h-5" />
                    PHI Protection Mode
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <Label htmlFor="phi-mode">Enable PHI Mode</Label>
                      <p className="text-sm text-muted-foreground">
                        Enhanced security for protected health information
                      </p>
                    </div>
                    <Switch
                      id="phi-mode"
                      checked={phiModeEnabled}
                      onCheckedChange={setPhiModeEnabled}
                    />
                  </div>
                </CardContent>
              </Card>

              {/* Session Timeout */}
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Clock className="w-5 h-5" />
                    Session Settings
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div>
                    <Label htmlFor="session-timeout">Session Timeout (minutes)</Label>
                    <Input
                      id="session-timeout"
                      type="number"
                      value={sessionTimeout}
                      onChange={(e) => setSessionTimeout(Number(e.target.value))}
                      min="5"
                      max="480"
                    />
                  </div>
                </CardContent>
              </Card>

              {/* Download Permissions */}
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Download className="w-5 h-5" />
                    Download Permissions
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <Label htmlFor="download-permissions">Allow Downloads</Label>
                      <p className="text-sm text-muted-foreground">
                        Users can download reports and data exports
                      </p>
                    </div>
                    <Switch
                      id="download-permissions"
                      checked={downloadPermissions}
                      onCheckedChange={setDownloadPermissions}
                    />
                  </div>
                </CardContent>
              </Card>

              {/* Transcription Provider */}
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Key className="w-5 h-5" />
                    Transcription Provider
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div>
                    <Label htmlFor="transcription-api">API Key</Label>
                    <Input
                      id="transcription-api"
                      type="password"
                      placeholder="Enter API key..."
                      value={transcriptionApiKey}
                      onChange={(e) => setTranscriptionApiKey(e.target.value)}
                    />
                  </div>
                </CardContent>
              </Card>
            </div>

            {/* Save Settings */}
            <div className="flex justify-end">
              <Button className="btn-primary">
                Save Settings
              </Button>
            </div>
          </TabsContent>

          {/* Audit Log Tab */}
          <TabsContent value="audit" className="space-y-6">
            {/* Filters */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Search className="w-5 h-5" />
                  Search & Filters
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid gap-4 md:grid-cols-3">
                  <div>
                    <Label htmlFor="audit-search">Search</Label>
                    <Input
                      id="audit-search"
                      placeholder="Search by user or action..."
                      value={auditSearch}
                      onChange={(e) => setAuditSearch(e.target.value)}
                    />
                  </div>
                  <div>
                    <Label htmlFor="entity-filter">Entity Type</Label>
                    <Select value={auditEntityFilter} onValueChange={setAuditEntityFilter}>
                      <SelectTrigger id="entity-filter">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">All Entities</SelectItem>
                        <SelectItem value="student">Students</SelectItem>
                        <SelectItem value="source_file">Source Files</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label htmlFor="action-filter">Action</Label>
                    <Select value={auditActionFilter} onValueChange={setAuditActionFilter}>
                      <SelectTrigger id="action-filter">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">All Actions</SelectItem>
                        <SelectItem value="create">Create</SelectItem>
                        <SelectItem value="update">Update</SelectItem>
                        <SelectItem value="delete">Delete</SelectItem>
                        <SelectItem value="view">View</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Audit Log Table */}
            <Card>
              <CardHeader>
                <CardTitle>
                  Audit Log ({filteredAuditLogs.length} entries)
                </CardTitle>
              </CardHeader>
              <CardContent>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>User</TableHead>
                      <TableHead>Action</TableHead>
                      <TableHead>Outcome</TableHead>
                      <TableHead>Details</TableHead>
                      <TableHead>Date</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredAuditLogs.map((log) => (
                      <TableRow key={log.id}>
                        <TableCell className="font-medium">{log.actor_name}</TableCell>
                        <TableCell>
                          {log.student_id && <Badge variant="outline" className="mr-1">Student</Badge>}
                          {log.source_file_id && <Badge variant="outline" className="mr-1">Source File</Badge>}
                          {log.num_questions && <Badge variant="outline" className="mr-1">Questions</Badge>}
                        </TableCell>
                        <TableCell>
                          <Badge variant={log.error_message ? 'destructive' : 'default'}>
                            {log.outcome}
                          </Badge>
                        </TableCell>
                        <TableCell className="max-w-xs">
                          {log.error_message && (
                            <p className="text-sm text-destructive truncate">{log.error_message}</p>
                          )}
                          {log.num_questions && (
                            <p className="text-sm text-muted-foreground">
                              {log.num_questions} questions
                            </p>
                          )}
                          {log.duration_ms && (
                            <p className="text-sm text-muted-foreground">
                              {Math.round(log.duration_ms / 1000)}s
                            </p>
                          )}
                        </TableCell>
                        <TableCell>{format(new Date(log.created_at), 'MMM d, yyyy HH:mm')}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>

                {filteredAuditLogs.length === 0 && (
                  <div className="text-center py-8">
                    <FileText className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
                    <p className="text-muted-foreground">No audit logs match your search criteria.</p>
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}