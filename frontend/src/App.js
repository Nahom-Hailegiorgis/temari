import React, { useState, useEffect } from 'react';
import OnboardingScreen from './components/OnboardingScreen';
import Dashboard from './components/Dashboard';
import ProjectEditor from './components/ProjectEditor';
import './styles/globals.css';

const API = '';  // uses CRA proxy to localhost:3001

export default function App() {
  // ── App state machine ──────────────────────────────────────────────────────
  // 'onboarding' | 'dashboard' | 'editor'
  const [screen, setScreen] = useState(() => {
    return localStorage.getItem('temari_onboarded') ? 'dashboard' : 'onboarding';
  });
  const [activeProjectId, setActiveProjectId] = useState(null);
  const [skillLevel, setSkillLevel] = useState(() => localStorage.getItem('temari_skill') || 'beginner');

  function handleOnboardingComplete(skill) {
    setSkillLevel(skill);
    localStorage.setItem('temari_skill', skill);
    localStorage.setItem('temari_onboarded', '1');
    setScreen('dashboard');
  }

  function openProject(id) {
    setActiveProjectId(id);
    setScreen('editor');
  }

  function backToDashboard() {
    setActiveProjectId(null);
    setScreen('dashboard');
  }

  if (screen === 'onboarding') {
    return <OnboardingScreen onComplete={handleOnboardingComplete} />;
  }
  if (screen === 'editor' && activeProjectId) {
    return <ProjectEditor projectId={activeProjectId} onBack={backToDashboard} skillLevel={skillLevel} />;
  }
  return <Dashboard onOpenProject={openProject} skillLevel={skillLevel} />;
}
