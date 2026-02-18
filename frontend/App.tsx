import React, { useState, useEffect, createContext, useContext, useCallback, useRef } from 'react';
import { AuthSession as Session } from '@supabase/supabase-js';
import { supabase } from './services/supabaseClient';
import Auth from './components/Auth';
import Dashboard from './components/Dashboard';
import Navbar from './components/Navbar';
import Sidebar from './components/Sidebar';
import LoadingSpinner from './components/LoadingSpinner';
import UploadProcessor from './components/UploadProcessor';
import CustomerManagement from './components/CustomerManagement';
import MeetingList from './components/MeetingList';
import CallHistory from './components/CallHistory';
import InfoPopup from './components/InfoPopup';
import SettingsPage from './components/SettingsPage';
import { UserProfile, Call, Customer, Meeting } from './types';

// Add AuthResponse, User, AuthError imports for explicit typing
import type { AuthResponse, User, AuthError } from '@supabase/supabase-js';

interface AuthContextType {
  session: Session | null;
  profile: UserProfile | null;
  setProfile: React.Dispatch<React.SetStateAction<UserProfile | null>>;
  setSession: React.Dispatch<React.SetStateAction<Session | null>>;
}

interface ThemeContextType {
  theme: string;
  toggleTheme: () => void;
  font: string;
  toggleFont: () => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);
const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};

export const useTheme = () => {
  const context = useContext(ThemeContext);
  if (context === undefined) {
    throw new Error('useTheme must be used within a ThemeProvider');
  }
  return context;
};

const THEMES = [
  'Clarity', 'Clean Corporate', 'Soft Modern', 'Deep Ocean', 'Carbon Minimalist'
];

const FONTS = ['Jura', 'SN Pro', 'Google Sans', 'Cause', 'Momo Trust Sans', 'Cosette Texte'];

const FONT_MAP: { [key: string]: string } = {
  'Jura': 'Jura, sans-serif',
  'SN Pro': 'Inter, sans-serif',
  'Google Sans': 'Noto Sans, sans-serif',
  'Cause': 'Titan One, sans-serif',
  'Momo Trust Sans': 'Quicksand, sans-serif',
  'Cosette Texte': 'Source Sans 3, sans-serif',
};

// Utility to add timeout to a promise
async function fetchWithTimeout<T>(promise: Promise<T>, timeoutMs: number): Promise<T> {
  let timeoutId: ReturnType<typeof setTimeout>;
  const timeoutPromise = new Promise<T>((_, reject) => {
    timeoutId = setTimeout(() => reject(new Error('Operation timed out')), timeoutMs);
  });
  try {
    const result = await Promise.race([promise, timeoutPromise]);
    return result;
  } finally {
    clearTimeout(timeoutId);
  }
}

const App: React.FC = () => {
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true); // Global app loading state
  const [appError, setAppError] = useState<string | null>(null);
  const [theme, setTheme] = useState<string>(() => {
    return localStorage.getItem('theme') || 'Clarity';
  });
  const [font, setFont] = useState<string>(() => {
    return localStorage.getItem('font') || 'Google Sans';
  });
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [selectedNavItem, setSelectedNavItem] = useState('Dashboard');
  const [fileToProcess, setFileToProcess] = useState<File | null>(null);
  const [isProcessingUpload, setIsProcessingUpload] = useState(false);
  const [calls, setCalls] = useState<Call[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [meetings, setMeetings] = useState<Meeting[]>([]);
  const [showInfoPopup, setShowInfoPopup] = useState(false);
  const [dashboardContentLoading, setDashboardContentLoading] = useState(false); // Loading for dashboard/content area

  // Ref to track if the initial full data load has completed
  const isInitialLoadRef = useRef(true);
  
  // NEW: Ref to track session inside event listeners to avoid stale closures
  const sessionRef = useRef<Session | null>(null);

  // Sync ref with state
  useEffect(() => {
    sessionRef.current = session;
  }, [session]);

  const getUserSuffix = useCallback((userId: string) => {
    return `_user_${userId.substring(0, 8)}`;
  }, []);

  const cleanNameForDisplay = useCallback((nameWithSuffix: string, userId: string): string => {
    const suffix = getUserSuffix(userId);
    if (nameWithSuffix.endsWith(suffix)) {
      return nameWithSuffix.substring(0, nameWithSuffix.length - suffix.length);
    }
    return nameWithSuffix;
  }, [getUserSuffix]);


  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('theme', theme);
  }, [theme]);

  useEffect(() => {
    document.body.style.fontFamily = FONT_MAP[font] || 'sans-serif';
    localStorage.setItem('font', font);
  }, [font]);

  const toggleTheme = useCallback(() => {
    setTheme((prevTheme) => {
      const currentIndex = THEMES.indexOf(prevTheme);
      const nextIndex = (currentIndex + 1) % THEMES.length;
      return THEMES[nextIndex];
    });
  }, [THEMES, setTheme]);

  const toggleFont = useCallback(() => {
    setFont((prevFont) => {
      const currentIndex = FONTS.indexOf(prevFont);
      const nextIndex = (currentIndex + 1) % FONTS.length;
      return FONTS[nextIndex];
    });
  }, [FONTS, setFont]);

  const toggleSidebar = useCallback(() => {
    setIsSidebarOpen((prev) => !prev);
  }, [setIsSidebarOpen]);

  const handleNavigate = useCallback((item: string) => {
    setSelectedNavItem(item);
    setShowInfoPopup(false);
  }, [setSelectedNavItem, setShowInfoPopup]);

  const handleStartUpload = useCallback((file: File) => {
    setFileToProcess(file);
    setIsProcessingUpload(true);
  }, [setFileToProcess, setIsProcessingUpload]);

  const handleUploadComplete = useCallback((newCall: Call) => {
    if (session?.user?.id) {
      const cleanedNewCall = {
        ...newCall,
        customer_name: newCall.customer_id ? cleanNameForDisplay(newCall.customer_name!, session.user.id) : null,
        meeting_name: newCall.meeting_id ? cleanNameForDisplay(newCall.meeting_name!, session.user.id) : null,
      };
      setCalls((prevCalls) => [cleanedNewCall, ...prevCalls]);
    } else {
      setCalls((prevCalls) => [newCall, ...prevCalls]);
    }
    setFileToProcess(null);
    setIsProcessingUpload(false);
    setSelectedNavItem('History');
  }, [session, cleanNameForDisplay, setCalls, setFileToProcess, setIsProcessingUpload, setSelectedNavItem]);

  const handleUploadCancel = useCallback(() => {
    setFileToProcess(null);
    setIsProcessingUpload(false);
  }, [setFileToProcess, setIsProcessingUpload]);

  const handleAddCustomerFromUpload = useCallback((newCustomer: Customer) => {
    if (session?.user?.id) {
      const cleanedCustomer = { ...newCustomer, name: cleanNameForDisplay(newCustomer.name, session.user.id) };
      setCustomers(prev => [...prev, cleanedCustomer].sort((a, b) => a.name.localeCompare(b.name)));
    }
  }, [session, cleanNameForDisplay, setCustomers]);

  const handleAddMeetingFromUpload = useCallback((newMeeting: Meeting) => {
    if (session?.user?.id) {
      const cleanedMeeting = { ...newMeeting, name: cleanNameForDisplay(newMeeting.name, session.user.id) };
      setMeetings(prev => [...[cleanedMeeting, ...prev]].sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()));
    }
  }, [session, cleanNameForDisplay, setMeetings]);

  useEffect(() => {
    const handleResize = () => {
      if (window.innerWidth >= 768) {
        setIsSidebarOpen(true);
      } else {
        setIsSidebarOpen(false);
      }
    };
    window.addEventListener('resize', handleResize);
    handleResize();
    return () => window.removeEventListener('resize', handleResize);
  }, [setIsSidebarOpen]);

  const getProfile = useCallback(async (userId: string, userMetadataUsername?: string) => {
    console.log(`[getProfile] Fetching profile for userId: ${userId}`);
    try {
      const { data, error, status } = await fetchWithTimeout(
        supabase.from('profiles').select(`id, username, created_at`).eq('id', userId).single() as unknown as Promise<any>,
        30000
      );

      if (error && status !== 406) {
        throw error;
      }

      if (data) {
        setProfile(data);
        if (data.username.startsWith('user_') && userMetadataUsername && data.username !== userMetadataUsername + getUserSuffix(userId)) {
          console.log(`[getProfile] Updating default username for user: ${userId} to ${userMetadataUsername}`);
          const { error: updateError } = await supabase
            .from('profiles')
            .update({ username: userMetadataUsername + getUserSuffix(userId) })
            .eq('id', userId);
          if (updateError) {
            console.error('[getProfile] Error updating default username:', updateError.message);
          } else {
            setProfile(prev => prev ? { ...prev, username: cleanNameForDisplay(userMetadataUsername + getUserSuffix(userId), userId) } : null);
          }
        } else {
           setProfile(prev => prev ? { ...prev, username: cleanNameForDisplay(prev.username, userId) } : null);
        }
      } else {
        const initialCleanUsername = userMetadataUsername || `user_${userId.substring(0, 8)}`;
        const initialUsernameWithSuffix = initialCleanUsername + getUserSuffix(userId);
        console.log(`[getProfile] Creating profile for new user: ${userId} with username: ${initialCleanUsername}`);
        const { error: insertError, data: newProfileData } = await supabase
          .from('profiles')
          .insert({ id: userId, username: initialUsernameWithSuffix })
          .select('*')
          .single();
        if (insertError) {
          throw insertError;
        }
        setProfile({ ...newProfileData, username: cleanNameForDisplay(newProfileData.username, userId) });
      }
      console.log(`[getProfile] Profile fetch complete for userId: ${userId}`);
    } catch (error: any) {
      console.error(`[getProfile] Error fetching/creating profile for userId ${userId}:`, error.message);
      throw error;
    }
  }, [supabase, getUserSuffix, cleanNameForDisplay, setProfile]);

  const fetchCustomers = useCallback(async (userId: string) => {
    console.log(`[fetchCustomers] Fetching customers for userId: ${userId}`);
    try {
      const { data, error } = await fetchWithTimeout(
        supabase.from('customers').select('*').eq('user_id', userId).order('name', { ascending: true }) as unknown as Promise<any>,
        15000
      );

      if (error) {
        throw error;
      }

      let currentCustomersInDB = (data || []);
      let cleanedCustomersForState = currentCustomersInDB.map(c => ({
        ...c,
        name: cleanNameForDisplay(c.name, userId)
      }));

      const cleanedDefaultCustomerName = 'Default Customer';
      const isDefaultCustomerPresentInCleanedList = cleanedCustomersForState.some(c => c.name === cleanedDefaultCustomerName);

      if (!isDefaultCustomerPresentInCleanedList) {
        console.log('[fetchCustomers] No default customer found, attempting to create one...');
        const nameToInsert = cleanedDefaultCustomerName + getUserSuffix(userId);
        const { data: newDefaultCustomer, error: insertError } = await supabase
          .from('customers')
          .insert({ user_id: userId, name: nameToInsert })
          .select('*')
          .single();

        if (insertError) {
          console.error('[fetchCustomers] Error creating default customer:', insertError.message);
        } else if (newDefaultCustomer) {
          console.log('[fetchCustomers] Default customer created successfully:', newDefaultCustomer);
          const cleanedNewDefaultCustomer = {
            ...newDefaultCustomer,
            name: cleanNameForDisplay(newDefaultCustomer.name, userId)
          };
          cleanedCustomersForState.push(cleanedNewDefaultCustomer);
          cleanedCustomersForState.sort((a, b) => a.name.localeCompare(b.name));
        }
      }

      const uniqueCustomersMap = new Map<string, Customer>();
      cleanedCustomersForState.forEach(c => uniqueCustomersMap.set(c.id, c));
      setCustomers(Array.from(uniqueCustomersMap.values()).sort((a, b) => a.name.localeCompare(b.name)));
      console.log(`[fetchCustomers] Customers fetch complete for userId: ${userId}`);
    } catch (err: any) {
      console.error(`[fetchCustomers] Error fetching customers for userId ${userId}:`, err.message);
      setAppError('Failed to load customers.');
      throw err;
    }
  }, [supabase, cleanNameForDisplay, getUserSuffix, setCustomers, setAppError]);

  const fetchMeetings = useCallback(async (userId: string) => {
    console.log(`[fetchMeetings] Fetching meetings for userId: ${userId}`);
    try {
      const { data, error } = await fetchWithTimeout(
        supabase.from('meetings').select('*').eq('user_id', userId).order('created_at', { ascending: false }) as unknown as Promise<any>,
        15000
      );

      if (error) {
        throw error;
      }

      let currentMeetingsInDB = (data || []);
      let cleanedMeetingsForState = currentMeetingsInDB.map(m => ({
        ...m,
        name: cleanNameForDisplay(m.name, userId)
      }));

      const cleanedDefaultMeetingName = 'Default Meeting';
      const isDefaultMeetingPresentInCleanedList = cleanedMeetingsForState.some(m => m.name === cleanedDefaultMeetingName);

      if (!isDefaultMeetingPresentInCleanedList) {
        console.log('[fetchMeetings] No default meeting found, attempting to create one...');
        const nameToInsert = cleanedDefaultMeetingName + getUserSuffix(userId);
        const { data: newDefaultMeeting, error: insertError } = await supabase
          .from('meetings')
          .insert({ user_id: userId, name: nameToInsert })
          .select('*')
          .single();

        if (insertError) {
          console.error('[fetchMeetings] Error creating default meeting:', insertError.message);
        } else if (newDefaultMeeting) {
          console.log('[fetchMeetings] Default meeting created successfully:', newDefaultMeeting);
          const cleanedNewDefaultMeeting = {
            ...newDefaultMeeting,
            name: cleanNameForDisplay(newDefaultMeeting.name, userId)
          };
          cleanedMeetingsForState.push(cleanedNewDefaultMeeting);
          cleanedMeetingsForState.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
        }
      }

      const uniqueMeetingsMap = new Map<string, Meeting>();
      cleanedMeetingsForState.forEach(m => uniqueMeetingsMap.set(m.id, m));
      setMeetings(Array.from(uniqueMeetingsMap.values()).sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()));
      console.log(`[fetchMeetings] Meetings fetch complete for userId: ${userId}`);
    } catch (err: any) {
      console.error(`[fetchMeetings] Error fetching meetings for userId ${userId}:`, err.message);
      setAppError('Failed to load meetings.');
      throw err;
    }
  }, [supabase, cleanNameForDisplay, getUserSuffix, setMeetings, setAppError]);

  const fetchCalls = useCallback(async (userId: string) => {
    console.log(`[fetchCalls] Fetching calls for userId: ${userId}`);
    try {
      const { data, error } = await fetchWithTimeout(
        supabase.from('calls').select('*').eq('user_id', userId).order('created_at', { ascending: false }) as unknown as Promise<any>,
        15000
      );

      if (error) {
        throw error;
      }
      setCalls(data || []);
      console.log(`[fetchCalls] Calls fetch complete for userId: ${userId}`);
    } catch (err: any) {
      console.error(`[fetchCalls] Error fetching calls for userId ${userId}:`, err.message);
      throw err;
    }
  }, [supabase, setCalls]);


  const handleSessionAndData = useCallback(async (currentSession: Session | null) => {
    console.log(`[handleSessionAndData] Entered. CurrentSession userId: ${currentSession ? currentSession.user.id : 'null'}`);
    setAppError(null);

    if (currentSession) {
      console.log(`[handleSessionAndData] User is logged in. Starting data fetches for user: ${currentSession.user.id}`);
      setDashboardContentLoading(true);
      const metadataUsername = currentSession.user.user_metadata?.username as string | undefined;
      try {
        await getProfile(currentSession.user.id, metadataUsername);
        await fetchCustomers(currentSession.user.id);
        await fetchMeetings(currentSession.user.id);
        await fetchCalls(currentSession.user.id);
        console.log(`[handleSessionAndData] All data fetches completed successfully for user: ${currentSession.user.id}`);
      } catch (error: any) {
        console.error('[handleSessionAndData] Error fetching user data after session:', error.message);
        setAppError(`Failed to load user data: ${error.message}. Please try refreshing.`);
        setProfile(null);
        setCustomers([]);
        setMeetings([]);
        setCalls([]);
      } finally {
        setDashboardContentLoading(false);
        console.log('[handleSessionAndData] Exiting. Dashboard content loading set to false.');
      }
    } else {
      console.log('[handleSessionAndData] No active session. Clearing user data.');
      setProfile(null);
      setCustomers([]);
      setMeetings([]);
      setCalls([]);
      setAppError(null);
      setDashboardContentLoading(false);
    }
    console.log('[handleSessionAndData] Exiting.');
  }, [
    supabase,
    getProfile,
    fetchCustomers,
    fetchMeetings,
    fetchCalls,
    setAppError,
    setDashboardContentLoading,
    setSession,
    setProfile,
    setCustomers,
    setMeetings,
    setCalls,
  ]);

  useEffect(() => {
    const initializeApp = async () => {
      console.log('--- App initialization started ---');
      setLoading(true);
      try {
        console.log('[initializeApp] Fetching initial session...');
        const authResponse = await fetchWithTimeout(
          supabase.auth.getSession(),
          15000
        ) as AuthResponse;
        
        const { data: { session: initialSession } } = authResponse;
        setSession(initialSession);
        // Sync Ref immediately for initialize
        sessionRef.current = initialSession; 

        console.log('[initializeApp] Initial session obtained:', initialSession ? initialSession.user.id : 'null');
        await handleSessionAndData(initialSession);
      } catch (error: any) {
        console.error('[initializeApp] Initial app load error:', error.message);
        setAppError(`Failed to initialize application: ${error.message}.`);
      } finally {
        setLoading(false);
        isInitialLoadRef.current = false;
        console.log('--- App initialization finished ---');
      }
    };

    initializeApp();

    console.log('[useEffect] Setting up auth state change listener...');
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      async (_event, newSession) => {
        console.log(`--- Auth state change detected. Event: ${_event}, New session userId: ${newSession ? newSession.user.id : 'null'} ---`);
        
        if (_event === 'SIGNED_OUT') {
          console.log('[onAuthStateChange] User signed out, explicitly clearing all states.');
          setSession(null);
          setProfile(null);
          setCustomers([]);
          setMeetings([]);
          setCalls([]);
          setAppError(null);
          setDashboardContentLoading(false);
          setLoading(false);
          isInitialLoadRef.current = true;
        } else if (newSession) {
          setSession(newSession); 

          // === FIX START: Prevent infinite loading on window focus ===
          // Check if we are already logged in as this user by comparing with the Ref
          const isSameUser = sessionRef.current?.user?.id === newSession.user.id;
          
          if (_event === 'SIGNED_IN' && isSameUser) {
             console.log('[onAuthStateChange] SIGNED_IN event for already authenticated user. Skipping data re-fetch to prevent stuck loading.');
             return; 
          }
          // === FIX END ===

          if (_event === 'SIGNED_IN' || (_event === 'INITIAL_SESSION' && isInitialLoadRef.current)) {
              console.log(`[onAuthStateChange] Handling ${_event} event: Fetching all user data.`);
              setLoading(true); // Only set loading for genuine new logins
              await handleSessionAndData(newSession);
              isInitialLoadRef.current = false;
              setLoading(false);
          } else if (_event === 'TOKEN_REFRESHED' || _event === 'USER_UPDATED') {
              console.log(`[onAuthStateChange] Handling ${_event} event: Session updated silently.`);
          }
        }
        console.log('--- Auth state change handler finished ---');
      }
    );

    return () => {
      console.log('[useEffect] Cleaning up auth state change listener.');
      subscription?.unsubscribe();
    };
  }, [
    supabase,
    handleSessionAndData,
    setLoading,
    setSession,
    setAppError,
    setProfile,
    setCustomers,
    setMeetings,
    setCalls,
    setDashboardContentLoading,
  ]);

  const renderMainContent = useCallback(() => {
    if (isProcessingUpload && fileToProcess) {
      return (
        <UploadProcessor
          file={fileToProcess}
          onUploadComplete={handleUploadComplete}
          onCancel={handleUploadCancel}
          allCalls={calls}
          customers={customers}
          meetings={meetings}
          getUserSuffix={getUserSuffix}
          cleanNameForDisplay={cleanNameForDisplay}
          onAddCustomer={handleAddCustomerFromUpload}
          onAddMeeting={handleAddMeetingFromUpload}
        />
      );
    }

    switch (selectedNavItem) {
      case 'Dashboard':
        return <Dashboard customers={customers} meetings={meetings} calls={calls} onShowInfo={() => setShowInfoPopup(true)} isDashboardContentLoading={dashboardContentLoading} />;
      case 'History':
        return <CallHistory calls={calls} setCalls={setCalls} customers={customers} meetings={meetings} />;
      case 'Customers':
        return <CustomerManagement customers={customers} setCustomers={setCustomers} getUserSuffix={getUserSuffix} cleanNameForDisplay={cleanNameForDisplay} />;
      case 'Meetings':
        return <MeetingList meetings={meetings} setMeetings={setMeetings} calls={calls} getUserSuffix={getUserSuffix} cleanNameForDisplay={cleanNameForDisplay} />;
      case 'Settings':
        return <SettingsPage />;
      default:
        return <Dashboard customers={customers} meetings={meetings} calls={calls} onShowInfo={() => setShowInfoPopup(true)} isDashboardContentLoading={dashboardContentLoading} />;
    }
  }, [
    isProcessingUpload,
    fileToProcess,
    handleUploadComplete,
    handleUploadCancel,
    calls,
    customers,
    meetings,
    getUserSuffix,
    cleanNameForDisplay,
    handleAddCustomerFromUpload,
    handleAddMeetingFromUpload,
    selectedNavItem,
    dashboardContentLoading,
    setCalls,
    setCustomers,
    setMeetings,
    setShowInfoPopup,
  ]);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[var(--color-bg-body)]">
        <LoadingSpinner />
      </div>
    );
  }

  if (appError) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[var(--color-bg-body)] p-4">
        <div className="bg-[var(--color-bg-card)] p-8 rounded-lg shadow-lg text-center max-w-md">
          <p className="text-[var(--color-error)] text-lg font-semibold mb-4">Error Loading Application:</p>
          <p className="text-[var(--color-text-secondary)] mb-6">{appError}</p>
          <button
            onClick={() => window.location.reload()}
            className="px-6 py-2 bg-[var(--color-primary)] text-white rounded-md hover:bg-[var(--color-primary-dark)] transition-colors duration-200"
          >
            Retry
          </button>
        </div>
      </div>
    );
  }

  return (
    <AuthContext.Provider value={{ session, profile, setProfile, setSession }}>
      <ThemeContext.Provider value={{ theme, toggleTheme, font, toggleFont }}>
        <div className="min-h-screen flex text-[var(--color-text-primary)] transition-colors duration-300">
          {session ? (
            <>
              <Sidebar
                isOpen={isSidebarOpen}
                toggleSidebar={toggleSidebar}
                activeNav={selectedNavItem}
                onNavigate={handleNavigate}
                theme={theme}
                toggleTheme={toggleTheme}
                font={font}
                toggleFont={toggleFont}
              />

              <div className={`flex-grow flex flex-col transition-all duration-300 ease-in-out
                ${isSidebarOpen ? 'md:ml-64' : 'md:ml-16'}
              `}>
                <Navbar
                  toggleSidebar={toggleSidebar}
                  selectedNavItem={selectedNavItem}
                  onStartUpload={handleStartUpload}
                  onShowInfoPopup={() => setShowInfoPopup(true)}
                />
                <main className="flex-grow p-4 md:p-8">
                  {renderMainContent()}
                </main>
              </div>

              {isSidebarOpen && window.innerWidth < 768 && (
                <div
                  className="fixed inset-0 bg-black bg-opacity-50 z-10 md:hidden"
                  onClick={toggleSidebar}
                ></div>
              )}

              {showInfoPopup && <InfoPopup isOpen={showInfoPopup} onClose={() => setShowInfoPopup(false)} />}
            </>
          ) : (
            <div className="flex-grow flex items-center justify-center">
              <Auth />
            </div>
          )}
        </div>
      </ThemeContext.Provider>
    </AuthContext.Provider>
  );
};

export default App;