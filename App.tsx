
import React, { useState, useEffect } from 'react';
import { UserMode, AppView, PetProfile } from './types';
import { INITIAL_HEALTH, INITIAL_PET_PROFILE } from './constants';
import { initVisionModel } from './services/visionModelService';

import AuthScreen from './components/AuthScreen';
import OnboardingScreen from './components/OnboardingScreen';
import Dashboard from './components/Dashboard';

const App: React.FC = () => {
  const [view, setView] = useState<AppView>(AppView.AUTH);
  const [userMode, setUserMode] = useState<UserMode>(UserMode.GUEST);
  const [petProfile, setPetProfile] = useState<PetProfile>(INITIAL_PET_PROFILE);

  const STORAGE_KEY = 'desktop_pet_profile';

  // 1. App启动时立即静默下载本地AI模型
  useEffect(() => {
    initVisionModel().catch(err => console.error("静默预加载失败:", err));
  }, []);

  useEffect(() => {
    const savedProfile = localStorage.getItem(STORAGE_KEY);
    if (savedProfile) {
      try {
        const parsed = JSON.parse(savedProfile);
        setPetProfile(parsed);
        setUserMode(UserMode.OWNER);
        setView(AppView.DASHBOARD);
      } catch (e) {
        console.error("Failed to parse saved profile", e);
      }
    }
  }, []);

  const handleLogin = (email: string) => {
    const savedProfile = localStorage.getItem(STORAGE_KEY);
    if (savedProfile) {
      try {
        setPetProfile(JSON.parse(savedProfile));
        setUserMode(UserMode.OWNER);
        setView(AppView.DASHBOARD);
      } catch (e) {
        handleRegister(email);
      }
    } else {
      handleRegister(email);
    }
  };

  const handleRegister = (email: string) => {
    setUserMode(UserMode.OWNER);
    setView(AppView.ONBOARDING);
  };

  const handleGuestAccess = () => {
    setUserMode(UserMode.GUEST);
    setPetProfile({
      ...INITIAL_PET_PROFILE,
      image: "https://images.unsplash.com/photo-1514888286974-6c03e2ca1dba?q=80&w=1000&auto=format&fit=crop"
    });
    setView(AppView.DASHBOARD);
  };

  const handleOnboardingComplete = (profile: PetProfile) => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(profile));
    setPetProfile(profile);
    setView(AppView.DASHBOARD);
  };

  const handleLogout = () => {
    setView(AppView.AUTH);
    setPetProfile(INITIAL_PET_PROFILE);
    setUserMode(UserMode.GUEST);
  };

  return (
    <>
      {view === AppView.AUTH && (
        <AuthScreen 
          onLogin={handleLogin} 
          onRegister={handleRegister}
          onGuestAccess={handleGuestAccess} 
        />
      )}

      {view === AppView.ONBOARDING && (
        <OnboardingScreen onComplete={handleOnboardingComplete} />
      )}

      {view === AppView.DASHBOARD && (
        <Dashboard 
          userMode={userMode} 
          petProfile={petProfile} 
          initialHealth={INITIAL_HEALTH}
          onLogout={handleLogout}
        />
      )}
    </>
  );
};

export default App;
