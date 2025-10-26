import { useState, useRef, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Send, Paperclip, Copy, ExternalLink, RefreshCw, FileText, Plus, Trash2 } from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import { n8nClient } from '@/lib/n8n';
import { useToast } from '@/hooks/use-toast';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Separator } from '@/components/ui/separator';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Label } from '@/components/ui/label';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { supabase } from '@/integrations/supabase/client';

interface Message {
  id: string;
  role: 'user' | 'assistant' | 'expert';
  content: string;
  citations?: Citation[];
  timestamp: Date;
}

interface Citation {
  title: string;
  snippet: string;
  url?: string;
}

interface ChatListItem {
  id: string;
  title: string;
  created_at: string;
  project_id: string | null;
  projects?: {
    name: string;
  } | null;
}

const Chat = () => {
  const { session, userProfile } = useAuth();
  const { toast } = useToast();
  const { chatId: urlChatId } = useParams();
  const navigate = useNavigate();
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [currentChatId, setCurrentChatId] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [showSaveDialog, setShowSaveDialog] = useState(false);
  const [analysisTitle, setAnalysisTitle] = useState('');
  const [allChats, setAllChats] = useState<ChatListItem[]>([]);
  const [isLoadingChats, setIsLoadingChats] = useState(false);
  const [projects, setProjects] = useState<{ id: string; name: string }[]>([]);
  const [selectedProjectId, setSelectedProjectId] = useState<string>('');
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Load or create chat on mount
  useEffect(() => {
    const initChat = async () => {
      if (!session?.user?.id || !userProfile?.org_id) return;

      const requestedChatId = urlChatId;

      try {
        if (requestedChatId) {
          // Load specific chat requested
          setCurrentChatId(requestedChatId);

          // Load messages for this chat
          const { data: chatMessages } = await supabase
            .from('messages')
            .select('*')
            .eq('chat_id', requestedChatId)
            .order('created_at', { ascending: true });

          if (chatMessages && chatMessages.length > 0) {
            setMessages(chatMessages.map(msg => ({
              id: msg.id.toString(),
              role: msg.role as 'user' | 'assistant' | 'expert',
              content: msg.content,
              citations: (msg.citations as any) as Citation[] | undefined,
              timestamp: new Date(msg.created_at || ''),
            })));
          }
        } else {
          // Load all chats for the list view
          setIsLoadingChats(true);
          const { data, error } = await supabase
            .from('chats')
            .select('id, title, created_at, project_id, projects(name)')
            .order('created_at', { ascending: false });

          if (error) throw error;
          setAllChats(data || []);
          setIsLoadingChats(false);
        }
      } catch (error) {
        console.error('Error initializing chat:', error);
        setIsLoadingChats(false);
      }
    };

    initChat();
  }, [session?.user?.id, userProfile?.org_id, urlChatId]);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const handleSend = async () => {
    console.log('handleSend called', {
      input: input.trim(),
      isLoading,
      hasSession: !!session,
      hasAccessToken: !!session?.access_token,
      hasUserProfile: !!userProfile,
      hasOrgId: !!userProfile?.org_id
    });
    
    if (!input.trim() || isLoading || !session?.access_token || !currentChatId) {
      console.log('handleSend blocked by conditions');
      return;
    }

    const userMessage: Message = {
      id: Date.now().toString(),
      role: 'user',
      content: input,
      timestamp: new Date(),
    };

    setMessages(prev => [...prev, userMessage]);
    setInput('');
    setIsLoading(true);

    // Save user message to database
    try {
      await supabase.from('messages').insert([{
        chat_id: currentChatId,
        role: 'user',
        content: userMessage.content,
      }]);
    } catch (error) {
      console.error('Error saving user message:', error);
    }

    try {
      // Prepare messages for n8n
      const chatMessages = [...messages, userMessage].map(msg => ({
        role: msg.role as 'user' | 'assistant' | 'system',
        content: msg.content
      }));

      console.log('Sending chat request with:', {
        messages: chatMessages,
        orgId: userProfile?.org_id,
        hasToken: !!session.access_token
      });

      const response = await n8nClient.chat({
        messages: chatMessages,
        orgId: userProfile?.org_id,
        sessionId: session?.user?.id
      }, session.access_token);

      console.log('Received response:', response);

      if (response.requestId) {
        // Request was escalated to human expert
        const escalationMessage: Message = {
          id: (Date.now() + 1).toString(),
          role: 'assistant',
          content: `I've escalated your question to our human experts due to low confidence in my answer. Your request ID is: ${response.requestId}. You can track its progress in the Requests section.`,
          timestamp: new Date(),
        };
        setMessages(prev => [...prev, escalationMessage]);
        
        // Save assistant message to database
        await supabase.from('messages').insert([{
          chat_id: currentChatId,
          role: 'assistant',
          content: escalationMessage.content,
        }]);
        
        toast({
          title: "Question escalated",
          description: `Your question has been sent to human experts. Request ID: ${response.requestId}`,
        });
      } else {
        // Normal AI response
        const assistantMessage: Message = {
          id: (Date.now() + 1).toString(),
          role: 'assistant',
          content: response.answer || response.message || 'No answer received.',
          citations: response.citations,
          timestamp: new Date(),
        };
        setMessages(prev => [...prev, assistantMessage]);
        
        // Save assistant message to database
        await supabase.from('messages').insert([{
          chat_id: currentChatId,
          role: 'assistant',
          content: assistantMessage.content,
          citations: (assistantMessage.citations || []) as any,
        }]);
      }
    } catch (error) {
      console.error('Error sending message:', error);
      
      // Show more specific error information
      let errorMessage = "Failed to send message. Please try again.";
      if (error instanceof Error) {
        if (error.message.includes('n8n workflow')) {
          errorMessage = "The AI workflow is experiencing issues. This usually means the n8n workflow needs to be configured or fixed. Please contact support.";
        } else if (error.message.includes('Chat service unavailable')) {
          errorMessage = "The chat service is temporarily unavailable. Please try again in a few moments.";
        } else if (error.message.includes('timed out')) {
          errorMessage = "Request timed out. The server is taking too long to respond. Please try again.";
        } else if (error.message.includes('N8n request failed') || error.message.includes('non-2xx')) {
          errorMessage = "The AI service returned an error. This usually indicates a configuration issue with the n8n workflow. Please check the workflow setup.";
        } else if (error.message.includes('Failed to fetch') || error.message.includes('NetworkError')) {
          errorMessage = "Network error: Unable to connect to the server. Please check your connection or try again later.";
        } else {
          errorMessage = `Error: ${error.message}`;
        }
      }
      
      toast({
        title: "Error",
        description: errorMessage,
        variant: "destructive",
      });

      // If we got a partial response from the server, show it in chat anyway
      if (error && typeof error === 'object' && 'responseData' in error && (error as any).responseData?.answer) {
        const fallbackResponse = (error as any).responseData;
        setMessages(prev => [...prev, {
          id: (Date.now() + 1).toString(),
          role: 'assistant',
          content: fallbackResponse.answer,
          citations: fallbackResponse.citations,
          timestamp: new Date(),
        }]);
      }
    } finally {
      setIsLoading(false);
    }
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const copyMessage = (content: string) => {
    navigator.clipboard.writeText(content);
  };

  const handleReviewResponse = async (messageIndex: number) => {
    // Find the previous user message
    const userMessage = messages[messageIndex - 1];
    if (!userMessage || userMessage.role !== 'user') {
      toast({
        title: "Error",
        description: "Could not find the previous question",
        variant: "destructive",
      });
      return;
    }

    // Resend the message
    setInput(userMessage.content);
    // Trigger send after a brief delay to ensure state is updated
    setTimeout(() => {
      handleSend();
    }, 100);
  };

  const handleGenerateRequest = async (messageIndex: number) => {
    const assistantMessage = messages[messageIndex];
    const userMessage = messages[messageIndex - 1];
    
    if (!userMessage || userMessage.role !== 'user') {
      toast({
        title: "Error",
        description: "Could not find the question for this response",
        variant: "destructive",
      });
      return;
    }

    if (!userProfile?.org_id || !session?.user?.id) {
      toast({
        title: "Error",
        description: "Missing user information",
        variant: "destructive",
      });
      return;
    }

    try {
      const { error } = await supabase.from('requests').insert({
        org_id: userProfile.org_id,
        user_id: session.user.id,
        question: userMessage.content,
        status: 'in_review',
      });

      if (error) throw error;

      toast({
        title: "Request created",
        description: "Your question has been submitted for expert review",
      });
    } catch (error) {
      console.error('Error creating request:', error);
      toast({
        title: "Error",
        description: "Failed to create request. Please try again.",
        variant: "destructive",
      });
    }
  };

  const handleNewAnalysis = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('Not authenticated');

      const { data: userData } = await supabase
        .from('users')
        .select('org_id')
        .eq('id', user.id)
        .single();

      if (!userData) throw new Error('User data not found');

      const { data: newChat, error } = await supabase
        .from('chats')
        .insert({
          user_id: user.id,
          org_id: userData.org_id,
          title: 'New Analysis',
        })
        .select()
        .single();

      if (error) throw error;

      toast({
        title: "New analysis created",
        description: "You can now begin a new conversation",
      });
      
      navigate(`/chat/${newChat.id}`);
    } catch (error) {
      console.error('Error creating new analysis:', error);
      toast({
        title: "Error",
        description: "Failed to create new analysis",
        variant: "destructive",
      });
    }
  };

  const handleDeleteChat = async (chatToDelete: string, title: string, e: React.MouseEvent) => {
    e.stopPropagation();
    
    if (!window.confirm(`Are you sure you want to delete "${title}"? This action cannot be undone.`)) {
      return;
    }

    try {
      const { error } = await supabase
        .from('chats')
        .delete()
        .eq('id', chatToDelete);

      if (error) throw error;

      toast({
        title: "Analysis deleted",
        description: "The analysis has been successfully deleted",
      });
      
      // Refresh the list
      const { data } = await supabase
        .from('chats')
        .select('id, title, created_at, project_id, projects(name)')
        .order('created_at', { ascending: false });
      
      setAllChats(data || []);
    } catch (error) {
      console.error('Error deleting chat:', error);
      toast({
        title: "Error",
        description: "Failed to delete analysis",
        variant: "destructive",
      });
    }
  };

  const handleChatClick = (id: string) => {
    navigate(`/chat/${id}`);
  };

  const handleSaveAnalysis = async () => {
    if (!currentChatId) {
      toast({
        title: "Error",
        description: "No active chat to save",
        variant: "destructive",
      });
      return;
    }

    // Load projects for selection
    try {
      const { data } = await supabase
        .from('projects')
        .select('id, name')
        .order('name');
      
      setProjects(data || []);

      // Load current chat's project
      const { data: chatData } = await supabase
        .from('chats')
        .select('title, project_id')
        .eq('id', currentChatId)
        .single();

      if (chatData) {
        setAnalysisTitle(chatData.title || 'Analysis');
        setSelectedProjectId(chatData.project_id || 'none');
      } else {
        setAnalysisTitle('Analysis');
        setSelectedProjectId('none');
      }

      setShowSaveDialog(true);
    } catch (error) {
      console.error('Error loading projects:', error);
      toast({
        title: "Error",
        description: "Failed to load projects",
        variant: "destructive",
      });
    }
  };

  const handleConfirmSave = async () => {
    if (!analysisTitle.trim()) {
      toast({
        title: "Error",
        description: "Please enter a title for the analysis",
        variant: "destructive",
      });
      return;
    }

    setIsSaving(true);
    try {
      const { error } = await supabase
        .from('chats')
        .update({ 
          title: analysisTitle.trim(),
          project_id: selectedProjectId === 'none' ? null : selectedProjectId
        })
        .eq('id', currentChatId);

      if (error) throw error;

      const projectName = selectedProjectId && selectedProjectId !== 'none'
        ? projects.find(p => p.id === selectedProjectId)?.name 
        : null;

      toast({
        title: "Analysis saved",
        description: projectName 
          ? `Saved as "${analysisTitle.trim()}" in project "${projectName}"`
          : `Saved as "${analysisTitle.trim()}"`,
      });
      
      setShowSaveDialog(false);
      setAnalysisTitle('');
      setSelectedProjectId('');
    } catch (error) {
      console.error('Error saving analysis:', error);
      toast({
        title: "Error",
        description: "Failed to save analysis. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsSaving(false);
    }
  };

  // If no chatId, show the list of all analyses
  if (!urlChatId) {
    if (isLoadingChats) {
      return (
        <div className="flex items-center justify-center h-full">
          <div className="animate-pulse">Loading analyses...</div>
        </div>
      );
    }

    return (
      <div className="h-full flex flex-col p-8">
        <div className="flex flex-col items-center mb-8">
          <h1 className="text-4xl font-bold mb-10">How can I help you today?</h1>
          <Button onClick={handleNewAnalysis} className="gap-2">
            <Plus className="h-4 w-4" />
            New Analysis
          </Button>
        </div>

        {allChats.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-64 border-2 border-dashed rounded-lg">
            <p className="text-lg font-medium mb-2">No analyses yet</p>
            <p className="text-muted-foreground mb-4">Start a new analysis to get insights from your documents</p>
            <Button onClick={handleNewAnalysis} className="gap-2">
              <Plus className="h-4 w-4" />
              Create First Analysis
            </Button>
          </div>
        ) : (
          <div className="space-y-2">
            {allChats.map((chat) => (
              <div
                key={chat.id}
                className="w-full text-left p-4 rounded-lg border bg-card hover:bg-accent/50 transition-colors group flex items-start justify-between gap-4 cursor-pointer"
                onClick={() => handleChatClick(chat.id)}
              >
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-1">
                    <h3 className="font-semibold text-foreground group-hover:text-primary transition-colors">
                      {chat.title || 'Untitled Analysis'}
                    </h3>
                    {chat.projects && (
                      <Badge variant="secondary" className="text-xs">
                        {chat.projects.name}
                      </Badge>
                    )}
                  </div>
                  <p className="text-sm text-muted-foreground line-clamp-1">
                    Click to view analysis details
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="text-sm text-muted-foreground whitespace-nowrap">
                    {new Date(chat.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                  </span>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8 text-muted-foreground hover:text-destructive"
                    onClick={(e) => handleDeleteChat(chat.id, chat.title || 'Untitled', e)}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="h-full flex overflow-hidden">
      {/* Save Analysis Dialog */}
      <Dialog open={showSaveDialog} onOpenChange={setShowSaveDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Save Analysis</DialogTitle>
            <DialogDescription>
              Enter a title and optionally associate this analysis with a project
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="analysis-title">
                Analysis Title
              </Label>
              <Input
                id="analysis-title"
                value={analysisTitle}
                onChange={(e) => setAnalysisTitle(e.target.value)}
                placeholder="Enter analysis title"
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    handleConfirmSave();
                  }
                }}
                autoFocus
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="project-select">
                Project (Optional)
              </Label>
              <Select value={selectedProjectId} onValueChange={setSelectedProjectId}>
                <SelectTrigger id="project-select">
                  <SelectValue placeholder="Select a project" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">No project</SelectItem>
                  {projects.map((project) => (
                    <SelectItem key={project.id} value={project.id}>
                      {project.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                setShowSaveDialog(false);
                setAnalysisTitle('');
                setSelectedProjectId('none');
              }}
            >
              Cancel
            </Button>
            <Button onClick={handleConfirmSave} disabled={isSaving}>
              {isSaving ? 'Saving...' : 'Save'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Chat area */}
      <div className="flex-1 flex flex-col h-full overflow-hidden">
        {/* Header bar */}
        <div className="border-b p-4 flex justify-end gap-2 flex-shrink-0">
          <Button
            onClick={handleNewAnalysis}
            variant="outline"
            size="sm"
          >
            New Analysis
          </Button>
          <Button
            onClick={handleSaveAnalysis}
            disabled={isSaving || !currentChatId}
            size="sm"
          >
            Save Analysis
          </Button>
        </div>
        
        <div className="flex-1 overflow-hidden">
          <ScrollArea className="h-full">
            <div className="space-y-4 max-w-4xl mx-auto p-4">
              {messages.map((message) => (
                <div
                  key={message.id}
                  className={`flex ${message.role === 'user' ? 'justify-end' : 'justify-start'}`}
                >
                  <div className={`max-w-[80%] ${message.role === 'user' ? 'ml-12' : 'mr-12'}`}>
                    <Card
                      className={
                        message.role === 'user'
                          ? 'bg-primary text-primary-foreground'
                          : 'bg-card'
                      }
                    >
                      <CardContent className="p-4">
                        <div className="flex items-start justify-between">
                          <div
                            className={`flex-1 prose prose-sm max-w-none dark:prose-invert ${
                              message.role === 'user' ? '[&_*]:text-primary-foreground' : ''
                            }`}
                          >
                            <ReactMarkdown
                              remarkPlugins={[remarkGfm]}
                              components={{
                                p: ({ children }) => <p className="mb-2 last:mb-0">{children}</p>,
                                strong: ({ children }) => <strong className="font-semibold">{children}</strong>,
                                ul: ({ children }) => <ul className="list-disc pl-4 my-2 space-y-1">{children}</ul>,
                                ol: ({ children }) => <ol className="list-decimal pl-4 my-2 space-y-1">{children}</ol>,
                                li: ({ children }) => <li className="text-sm">{children}</li>,
                              }}
                            >
                              {message.content}
                            </ReactMarkdown>
                          </div>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="ml-2 h-6 w-6 opacity-50 hover:opacity-100"
                            onClick={() => copyMessage(message.content)}
                          >
                            <Copy className="h-3 w-3" />
                          </Button>
                        </div>

                        {message.citations && message.citations.length > 0 && (
                          <div className="mt-4 pt-3 border-t">
                            <h4 className="text-sm font-medium mb-2">Sources:</h4>
                            <div className="space-y-2">
                              {message.citations.map((citation, index) => (
                                <div key={index} className="p-3 bg-muted rounded text-sm">
                                  <div className="flex items-start justify-between">
                                    <div className="flex-1">
                                      <p className="font-medium mb-2">{citation.title}</p>
                                      <div className="text-muted-foreground text-xs mt-1 space-y-2 whitespace-pre-wrap font-mono">
                                        {citation.snippet}
                                      </div>
                                    </div>
                                    {citation.url && (
                                      <Button
                                        variant="ghost"
                                        size="icon"
                                        className="h-6 w-6 ml-2 flex-shrink-0"
                                        asChild
                                      >
                                        <a href={citation.url} target="_blank" rel="noopener noreferrer">
                                          <ExternalLink className="h-3 w-3" />
                                        </a>
                                      </Button>
                                    )}
                                  </div>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}
                      </CardContent>
                    </Card>

                    {message.role === 'assistant' && (
                      <div className="flex items-center gap-2 mt-2">
                        <Button
                          variant="ghost"
                          size="sm"
                          className="h-7 text-xs"
                          onClick={() => handleReviewResponse(messages.indexOf(message))}
                        >
                          <RefreshCw className="h-3 w-3 mr-1" />
                          Review Response
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          className="h-7 text-xs"
                          onClick={() => handleGenerateRequest(messages.indexOf(message))}
                        >
                          <FileText className="h-3 w-3 mr-1" />
                          Generate Request
                        </Button>
                      </div>
                    )}

                    <div
                      className={`text-xs text-muted-foreground mt-1 ${
                        message.role === 'user' ? 'text-right' : 'text-left'
                      }`}
                    >
                      {message.timestamp.toLocaleTimeString()}
                    </div>
                  </div>
                </div>
              ))}

              {isLoading && (
                <div className="flex justify-start mr-12">
                  <Card className="bg-card">
                    <CardContent className="p-4">
                      <div className="flex items-center space-x-2">
                        <div className="animate-pulse flex space-x-1">
                          <div className="h-2 w-2 bg-muted-foreground rounded-full" />
                          <div className="h-2 w-2 bg-muted-foreground rounded-full" />
                          <div className="h-2 w-2 bg-muted-foreground rounded-full" />
                        </div>
                        <span className="text-sm text-muted-foreground">Searching in the documents...</span>
                      </div>
                    </CardContent>
                  </Card>
                </div>
              )}

              <div ref={messagesEndRef} />
            </div>
          </ScrollArea>
        </div>

        {/* Input area */}
        <div className="border-t p-4 flex-shrink-0">
          <div className="max-w-4xl mx-auto">
            {/* Debug info - remove in production */}
            {import.meta.env.DEV && (
              <div className="mb-2 text-xs text-muted-foreground">
                Debug: Session: {session ? '✓' : '✗'} | 
                Access Token: {session?.access_token ? '✓' : '✗'} | 
                User Profile: {userProfile ? '✓' : '✗'} | 
                Org ID: {userProfile?.org_id ? '✓' : '✗'}
              </div>
            )}
            
            <div className="flex items-end space-x-2">
              <Button variant="outline" size="icon">
                <Paperclip className="h-4 w-4" />
              </Button>
              <div className="flex-1">
                <Input
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyPress={handleKeyPress}
                  placeholder="Ask about energy regulations..."
                  className="min-h-[40px]"
                  disabled={isLoading}
                />
              </div>
              <Button 
                onClick={handleSend} 
                disabled={!input.trim() || isLoading || !session?.access_token}
                title={
                  !session?.access_token ? "Not authenticated" :
                  !input.trim() ? "Enter a message" :
                  isLoading ? "Sending..." : "Send message"
                }
              >
                <Send className="h-4 w-4" />
              </Button>
            </div>
            
            {/* Show helpful message if user can't send */}
            {!session?.access_token && (
              <div className="mt-2 text-sm text-destructive">
                Please log in to send messages
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Citations sidebar */}
      <div className="w-80 border-l bg-card flex flex-col hidden lg:flex overflow-hidden">
        <h3 className="font-semibold p-4 pb-2 flex-shrink-0">Extractos relevantes:</h3>
        <div className="flex-1 px-4 pb-4 overflow-hidden">
          <div className="space-y-4">
            {messages
              .filter(msg => msg.role === 'assistant' && msg.citations && msg.citations.length > 0)
              .flatMap(msg => msg.citations || [])
              .map((citation, index) => (
                <Card key={index}>
                  <CardContent className="p-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex-1">
                        <h4 className="font-medium text-sm mb-2">{citation.title}</h4>
                        <p className="text-xs text-muted-foreground leading-relaxed">
                          "{citation.snippet}"
                        </p>
                      </div>
                      {citation.url && (
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-6 w-6 flex-shrink-0"
                          asChild
                        >
                          <a href={citation.url} target="_blank" rel="noopener noreferrer">
                            <ExternalLink className="h-3 w-3" />
                          </a>
                        </Button>
                      )}
                    </div>
                    <Badge variant="secondary" className="mt-2 text-xs">
                      Documento
                    </Badge>
                  </CardContent>
                </Card>
              ))}
            
            {messages.every(msg => !msg.citations || msg.citations.length === 0) && (
              <div className="text-sm text-muted-foreground text-center py-8">
                No hay extractos disponibles aún. Las citas aparecerán aquí cuando el asistente responda con referencias a documentos.
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default Chat;