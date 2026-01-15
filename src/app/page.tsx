'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Moon, Music, Waves, BookOpen, BarChart3, Home, LogOut, Heart } from 'lucide-react';
import { AudioPlayer } from '@/components/custom/AudioPlayer';
import { SleepTracker } from '@/components/custom/SleepTracker';
import { SleepChart } from '@/components/custom/SleepChart';
import InstallPrompt from '@/components/custom/InstallPrompt';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { supabase, AudioContent, SleepRecord } from '@/lib/supabase';
import { toast } from 'sonner';

type Category = 'meditation' | 'music' | 'nature' | 'story';
type View = 'home' | 'library' | 'tracker' | 'stats';

const categoryLabels: Record<Category, string> = {
  meditation: 'Meditação',
  music: 'Música',
  nature: 'Natureza',
  story: 'Histórias',
};

export default function SleepApp() {
  const router = useRouter();
  const [currentView, setCurrentView] = useState<View>('home');
  const [selectedCategory, setSelectedCategory] = useState<Category>('meditation');
  const [currentAudio, setCurrentAudio] = useState<AudioContent | null>(null);
  const [audioLibrary, setAudioLibrary] = useState<AudioContent[]>([]);
  const [sleepRecords, setSleepRecords] = useState<SleepRecord[]>([]);
  const [favorites, setFavorites] = useState<Set<string>>(new Set());
  const [user, setUser] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    checkUser();
    loadAudioLibrary();
  }, []);

  useEffect(() => {
    if (user) {
      loadSleepRecords();
      loadFavorites();
    }
  }, [user]);

  const checkUser = async () => {
    try {
      if (!supabase) {
        console.error('Supabase não configurado');
        router.push('/auth');
        return;
      }

      const { data: { session }, error } = await supabase.auth.getSession();
      
      if (error) {
        console.error('Erro ao verificar sessão:', error);
        router.push('/auth');
        return;
      }

      if (!session) {
        router.push('/auth');
        return;
      }

      setUser(session.user);
    } catch (error) {
      console.error('Error checking user:', error);
      router.push('/auth');
    } finally {
      setLoading(false);
    }
  };

  const loadAudioLibrary = async () => {
    try {
      if (!supabase) return;

      const { data, error } = await supabase
        .from('audio_contents')
        .select('*')
        .order('created_at', { ascending: false });

      if (error) throw error;

      setAudioLibrary(data.map(item => ({
        id: item.id,
        title: item.title,
        description: item.description,
        category: item.category as Category,
        duration: item.duration,
        imageUrl: item.image_url,
        audioUrl: item.audio_url,
      })));
    } catch (error) {
      console.error('Error loading audio library:', error);
      toast.error('Erro ao carregar biblioteca');
    }
  };

  const loadSleepRecords = async () => {
    if (!user || !supabase) return;

    try {
      const { data, error } = await supabase
        .from('sleep_records')
        .select('*')
        .eq('user_id', user.id)
        .order('date', { ascending: true });

      if (error) throw error;

      setSleepRecords(data.map(record => ({
        id: record.id,
        user_id: record.user_id,
        date: record.date,
        duration: record.duration,
        quality: record.quality,
        deepSleep: record.deep_sleep,
        lightSleep: record.light_sleep,
        rem: record.rem,
        awake: record.awake,
      })));
    } catch (error) {
      console.error('Error loading sleep records:', error);
    }
  };

  const loadFavorites = async () => {
    if (!user || !supabase) return;

    try {
      const { data, error } = await supabase
        .from('user_favorites')
        .select('content_id')
        .eq('user_id', user.id);

      if (error) throw error;

      setFavorites(new Set(data.map(f => f.content_id)));
    } catch (error) {
      console.error('Error loading favorites:', error);
    }
  };

  const toggleFavorite = async (contentId: string) => {
    if (!user || !supabase) return;

    try {
      if (favorites.has(contentId)) {
        const { error } = await supabase
          .from('user_favorites')
          .delete()
          .eq('user_id', user.id)
          .eq('content_id', contentId);

        if (error) throw error;

        setFavorites(prev => {
          const newSet = new Set(prev);
          newSet.delete(contentId);
          return newSet;
        });
        toast.success('Removido dos favoritos');
      } else {
        const { error } = await supabase
          .from('user_favorites')
          .insert({ user_id: user.id, content_id: contentId });

        if (error) throw error;

        setFavorites(prev => new Set(prev).add(contentId));
        toast.success('Adicionado aos favoritos');
      }
    } catch (error) {
      console.error('Error toggling favorite:', error);
      toast.error('Erro ao atualizar favoritos');
    }
  };

  const handleLogout = async () => {
    if (!supabase) return;
    await supabase.auth.signOut();
    router.push('/auth');
  };

  const handleStartTracking = async () => {
    if (!user || !supabase) return;

    const today = new Date().toISOString().split('T')[0];
    
    // Simular dados de sono (em produção, viria de sensores)
    const newRecord = {
      user_id: user.id,
      date: today,
      duration: 7.5,
      quality: 85,
      deep_sleep: 25,
      light_sleep: 50,
      rem: 20,
      awake: 5,
    };

    try {
      const { error } = await supabase
        .from('sleep_records')
        .upsert(newRecord, { onConflict: 'user_id,date' });

      if (error) throw error;

      toast.success('Registro de sono salvo!');
      loadSleepRecords();
    } catch (error) {
      console.error('Error saving sleep record:', error);
      toast.error('Erro ao salvar registro');
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-[#0f172a] via-[#1e293b] to-[#1e3a8a] flex items-center justify-center">
        <div className="text-white text-xl">Carregando...</div>
      </div>
    );
  }

  const latestRecord = sleepRecords[sleepRecords.length - 1] || {
    duration: 0,
    quality: 0,
    deepSleep: 0,
    lightSleep: 0,
    rem: 0,
    awake: 0,
  };

  const getCategoryIcon = (category: Category) => {
    switch (category) {
      case 'meditation': return <Moon className="w-5 h-5" />;
      case 'music': return <Music className="w-5 h-5" />;
      case 'nature': return <Waves className="w-5 h-5" />;
      case 'story': return <BookOpen className="w-5 h-5" />;
    }
  };

  const filteredContent = audioLibrary.filter(item => item.category === selectedCategory);

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#0f172a] via-[#1e293b] to-[#1e3a8a] pb-32">
      {/* Header */}
      <header className="sticky top-0 z-40 bg-gradient-to-r from-[#0f172a]/95 to-[#1e3a8a]/95 backdrop-blur-xl border-b border-blue-500/20 shadow-lg">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-full bg-gradient-to-br from-blue-500 to-blue-600 flex items-center justify-center shadow-lg shadow-blue-500/50">
                <Moon className="w-5 h-5 sm:w-6 sm:h-6 text-white" />
              </div>
              <div>
                <h1 className="text-xl sm:text-2xl font-bold text-white">DreamWell</h1>
                <p className="text-xs sm:text-sm text-blue-300">Olá, {user?.user_metadata?.name || 'Usuário'}</p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <div className="text-right mr-2">
                <p className="text-xs text-blue-300">Qualidade</p>
                <p className="text-lg sm:text-xl font-bold text-white">{latestRecord.quality}%</p>
              </div>
              <Button
                variant="ghost"
                size="icon"
                onClick={handleLogout}
                className="text-blue-300 hover:text-white hover:bg-blue-500/10"
              >
                <LogOut className="w-5 h-5" />
              </Button>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-6 sm:py-8">
        {/* Home View */}
        {currentView === 'home' && (
          <div className="space-y-6 sm:space-y-8">
            {/* Welcome Section */}
            <div className="text-center space-y-3">
              <h2 className="text-2xl sm:text-3xl font-bold text-white">
                Boa noite! 🌙
              </h2>
              <p className="text-blue-300 text-sm sm:text-base max-w-2xl mx-auto">
                Relaxe e prepare-se para uma noite tranquila com nossa biblioteca de conteúdos
              </p>
            </div>

            {/* Quick Stats */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4">
              <Card className="bg-gradient-to-br from-blue-950/50 to-blue-900/30 backdrop-blur-sm border-blue-500/20 p-4 text-center">
                <p className="text-2xl sm:text-3xl font-bold text-white mb-1">{latestRecord.duration}h</p>
                <p className="text-xs text-blue-300">Última Noite</p>
              </Card>
              <Card className="bg-gradient-to-br from-blue-950/50 to-blue-900/30 backdrop-blur-sm border-blue-500/20 p-4 text-center">
                <p className="text-2xl sm:text-3xl font-bold text-white mb-1">{latestRecord.deepSleep}%</p>
                <p className="text-xs text-blue-300">Sono Profundo</p>
              </Card>
              <Card className="bg-gradient-to-br from-blue-950/50 to-blue-900/30 backdrop-blur-sm border-blue-500/20 p-4 text-center">
                <p className="text-2xl sm:text-3xl font-bold text-white mb-1">{sleepRecords.length}</p>
                <p className="text-xs text-blue-300">Dias Rastreados</p>
              </Card>
              <Card className="bg-gradient-to-br from-blue-950/50 to-blue-900/30 backdrop-blur-sm border-blue-500/20 p-4 text-center">
                <p className="text-2xl sm:text-3xl font-bold text-white mb-1">{audioLibrary.length}</p>
                <p className="text-xs text-blue-300">Conteúdos</p>
              </Card>
            </div>

            {/* Featured Content */}
            <div>
              <h3 className="text-xl font-semibold text-white mb-4">Recomendados para Você</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {audioLibrary.slice(0, 6).map((content) => (
                  <Card
                    key={content.id}
                    className="bg-gradient-to-br from-blue-950/50 to-blue-900/30 backdrop-blur-sm border-blue-500/20 overflow-hidden hover:border-blue-400/40 transition-all duration-300 cursor-pointer group"
                    onClick={() => setCurrentAudio(content)}
                  >
                    <div className="relative h-40 sm:h-48 overflow-hidden">
                      <img
                        src={content.imageUrl}
                        alt={content.title}
                        className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-300"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-[#0f172a] via-transparent to-transparent" />
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={(e) => {
                          e.stopPropagation();
                          toggleFavorite(content.id);
                        }}
                        className="absolute top-2 right-2 bg-black/30 hover:bg-black/50"
                      >
                        <Heart
                          className={`w-5 h-5 ${
                            favorites.has(content.id)
                              ? 'fill-red-500 text-red-500'
                              : 'text-white'
                          }`}
                        />
                      </Button>
                      <div className="absolute bottom-3 left-3 right-3">
                        <h4 className="text-white font-semibold text-sm mb-1 line-clamp-1">
                          {content.title}
                        </h4>
                        <p className="text-blue-300 text-xs">{content.duration}</p>
                      </div>
                    </div>
                  </Card>
                ))}
              </div>
            </div>

            {/* Quick Actions */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4">
              <Button
                onClick={() => setCurrentView('library')}
                className="h-auto py-6 flex flex-col gap-2 bg-gradient-to-br from-blue-500 to-blue-600 hover:from-blue-600 hover:to-blue-700 shadow-lg shadow-blue-500/30"
              >
                <Music className="w-6 h-6" />
                <span className="text-sm">Biblioteca</span>
              </Button>
              <Button
                onClick={() => setCurrentView('tracker')}
                className="h-auto py-6 flex flex-col gap-2 bg-gradient-to-br from-blue-500 to-blue-600 hover:from-blue-600 hover:to-blue-700 shadow-lg shadow-blue-500/30"
              >
                <Moon className="w-6 h-6" />
                <span className="text-sm">Rastrear</span>
              </Button>
              <Button
                onClick={() => setCurrentView('stats')}
                className="h-auto py-6 flex flex-col gap-2 bg-gradient-to-br from-blue-500 to-blue-600 hover:from-blue-600 hover:to-blue-700 shadow-lg shadow-blue-500/30"
              >
                <BarChart3 className="w-6 h-6" />
                <span className="text-sm">Estatísticas</span>
              </Button>
              <Button
                onClick={() => setCurrentAudio(audioLibrary[0])}
                className="h-auto py-6 flex flex-col gap-2 bg-gradient-to-br from-blue-500 to-blue-600 hover:from-blue-600 hover:to-blue-700 shadow-lg shadow-blue-500/30"
              >
                <Waves className="w-6 h-6" />
                <span className="text-sm">Relaxar</span>
              </Button>
            </div>
          </div>
        )}

        {/* Library View */}
        {currentView === 'library' && (
          <div className="space-y-6">
            <div className="flex items-center justify-between">
              <h2 className="text-2xl font-bold text-white">Biblioteca</h2>
              <Button
                variant="ghost"
                onClick={() => setCurrentView('home')}
                className="text-blue-300 hover:text-white"
              >
                <Home className="w-5 h-5" />
              </Button>
            </div>

            <Tabs value={selectedCategory} onValueChange={(v) => setSelectedCategory(v as Category)}>
              <TabsList className="grid grid-cols-4 w-full bg-blue-950/50 border border-blue-500/20">
                {(['meditation', 'music', 'nature', 'story'] as Category[]).map((cat) => (
                  <TabsTrigger
                    key={cat}
                    value={cat}
                    className="data-[state=active]:bg-blue-500 data-[state=active]:text-white"
                  >
                    <span className="flex items-center gap-2 text-xs sm:text-sm">
                      {getCategoryIcon(cat)}
                      <span className="hidden sm:inline">{categoryLabels[cat]}</span>
                    </span>
                  </TabsTrigger>
                ))}
              </TabsList>

              <TabsContent value={selectedCategory} className="mt-6">
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {filteredContent.map((content) => (
                    <Card
                      key={content.id}
                      className="bg-gradient-to-br from-blue-950/50 to-blue-900/30 backdrop-blur-sm border-blue-500/20 overflow-hidden hover:border-blue-400/40 transition-all duration-300 cursor-pointer group"
                      onClick={() => setCurrentAudio(content)}
                    >
                      <div className="relative h-48 overflow-hidden">
                        <img
                          src={content.imageUrl}
                          alt={content.title}
                          className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-300"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-[#0f172a] via-transparent to-transparent" />
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={(e) => {
                            e.stopPropagation();
                            toggleFavorite(content.id);
                          }}
                          className="absolute top-2 right-2 bg-black/30 hover:bg-black/50"
                        >
                          <Heart
                            className={`w-5 h-5 ${
                              favorites.has(content.id)
                                ? 'fill-red-500 text-red-500'
                                : 'text-white'
                            }`}
                          />
                        </Button>
                      </div>
                      <div className="p-4">
                        <h3 className="text-white font-semibold mb-2">{content.title}</h3>
                        <p className="text-blue-300 text-sm mb-3 line-clamp-2">{content.description}</p>
                        <div className="flex items-center justify-between">
                          <span className="text-blue-400 text-sm">{content.duration}</span>
                          <Button
                            size="sm"
                            className="bg-blue-500 hover:bg-blue-600"
                            onClick={(e) => {
                              e.stopPropagation();
                              setCurrentAudio(content);
                            }}
                          >
                            Ouvir
                          </Button>
                        </div>
                      </div>
                    </Card>
                  ))}
                </div>
              </TabsContent>
            </Tabs>
          </div>
        )}

        {/* Tracker View */}
        {currentView === 'tracker' && (
          <div className="space-y-6">
            <div className="flex items-center justify-between">
              <h2 className="text-2xl font-bold text-white">Monitoramento</h2>
              <Button
                variant="ghost"
                onClick={() => setCurrentView('home')}
                className="text-blue-300 hover:text-white"
              >
                <Home className="w-5 h-5" />
              </Button>
            </div>
            <SleepTracker
              latestRecord={latestRecord}
              onStartTracking={handleStartTracking}
            />
          </div>
        )}

        {/* Stats View */}
        {currentView === 'stats' && (
          <div className="space-y-6">
            <div className="flex items-center justify-between">
              <h2 className="text-2xl font-bold text-white">Estatísticas</h2>
              <Button
                variant="ghost"
                onClick={() => setCurrentView('home')}
                className="text-blue-300 hover:text-white"
              >
                <Home className="w-5 h-5" />
              </Button>
            </div>
            <SleepChart records={sleepRecords} />
          </div>
        )}
      </main>

      {/* Audio Player */}
      {currentAudio && (
        <AudioPlayer
          content={currentAudio}
          onClose={() => setCurrentAudio(null)}
        />
      )}

      {/* Install Prompt */}
      <InstallPrompt />

      {/* Bottom Navigation */}
      <nav className="fixed bottom-0 left-0 right-0 bg-gradient-to-t from-[#0f172a] to-[#1e293b]/95 backdrop-blur-xl border-t border-blue-500/20 shadow-2xl z-40">
        <div className="max-w-7xl mx-auto px-4 py-3">
          <div className="grid grid-cols-4 gap-2">
            <Button
              variant="ghost"
              onClick={() => setCurrentView('home')}
              className={`flex flex-col gap-1 h-auto py-3 ${
                currentView === 'home'
                  ? 'text-blue-400 bg-blue-500/10'
                  : 'text-blue-300 hover:text-white hover:bg-blue-500/10'
              }`}
            >
              <Home className="w-5 h-5" />
              <span className="text-xs">Início</span>
            </Button>
            <Button
              variant="ghost"
              onClick={() => setCurrentView('library')}
              className={`flex flex-col gap-1 h-auto py-3 ${
                currentView === 'library'
                  ? 'text-blue-400 bg-blue-500/10'
                  : 'text-blue-300 hover:text-white hover:bg-blue-500/10'
              }`}
            >
              <Music className="w-5 h-5" />
              <span className="text-xs">Biblioteca</span>
            </Button>
            <Button
              variant="ghost"
              onClick={() => setCurrentView('tracker')}
              className={`flex flex-col gap-1 h-auto py-3 ${
                currentView === 'tracker'
                  ? 'text-blue-400 bg-blue-500/10'
                  : 'text-blue-300 hover:text-white hover:bg-blue-500/10'
              }`}
            >
              <Moon className="w-5 h-5" />
              <span className="text-xs">Rastrear</span>
            </Button>
            <Button
              variant="ghost"
              onClick={() => setCurrentView('stats')}
              className={`flex flex-col gap-1 h-auto py-3 ${
                currentView === 'stats'
                  ? 'text-blue-400 bg-blue-500/10'
                  : 'text-blue-300 hover:text-white hover:bg-blue-500/10'
              }`}
            >
              <BarChart3 className="w-5 h-5" />
              <span className="text-xs">Stats</span>
            </Button>
          </div>
        </div>
      </nav>
    </div>
  );
}
