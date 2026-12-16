import React from 'react';
import { StoreProvider, useResumeAgent } from './store/useResumeAgentStore';
import { HomeView } from './components/HomeView';
import { UserSelectView } from './components/UserSelectView';
import { FolderStackView } from './components/FolderStackView';
import { FolderDetailView } from './components/FolderDetailView';
import { ProfileLibraryView } from './components/ProfileLibraryView';
import { ChatWorkspaceView } from './components/ChatWorkspaceView';
import { ResumeLibraryView } from './components/ResumeLibraryView';
import { SettingsView } from './components/SettingsView';

const ActiveRouter: React.FC = () => {
  const { activeView } = useResumeAgent();

  switch (activeView) {
    case 'home':
      return <HomeView />;
    case 'user-select':
      return <UserSelectView />;
    case 'folder-stack':
      return <FolderStackView />;
    case 'folder-detail':
      return <FolderDetailView />;
    case 'profile-library':
      return <ProfileLibraryView />;
    case 'chat':
      return <ChatWorkspaceView />;
    case 'resume-library':
      return <ResumeLibraryView />;
    case 'settings-ai':
    case 'settings-export':
    case 'settings-templates':
      return <SettingsView />;
    default:
      return <HomeView />;
  }
};

export default function App() {
  return (
    <StoreProvider>
      <div data-tauri-drag-region className="fixed top-0 left-0 right-0 h-3 z-50" aria-hidden="true" />
      <ActiveRouter />
    </StoreProvider>
  );
}