export type ExamKind = 'JEE' | 'NEET';

export interface Profile {
  name: string;
  exam: ExamKind;
  targetYear: number;
  examDate: string;
  questionTarget: number;
  signedIn: boolean;
}

export interface Task {
  id: string;
  title: string;
  subject: string;
  date: string;
  done: boolean;
}

export interface Session {
  id: string;
  date: string;
  subject: string;
  seconds: number;
  mode: 'pomodoro' | 'flow';
}

export interface Chapter {
  id: string;
  subject: string;
  name: string;
  status: 0 | 1 | 2 | 3;
}

export interface Mock {
  id: string;
  name: string;
  score: number;
  max: number;
  date: string;
}

export interface Mistake {
  id: string;
  subject: string;
  type: string;
  chapter: string;
  note: string;
  date: string;
}

export interface Target {
  id: string;
  title: string;
  stage: 0 | 1 | 2;
  horizon: 'weekly' | 'long';
}

export interface Group {
  id: string;
  name: string;
  code: string;
  goal: number;
  remote: boolean;
}

export interface Room {
  id: string;
  name: string;
  type: string;
  joined: boolean;
  remote: boolean;
}

export interface Settings {
  geminiKey: string;
  discordClientId: string;
  discordRpc: boolean;
  showCountdown: boolean;
  focusMinutes: number;
  breakMinutes: number;
}

export interface ChatMessage {
  role: 'user' | 'assistant';
  text: string;
}

export interface AppData {
  profile: Profile;
  tasks: Task[];
  sessions: Session[];
  chapters: Chapter[];
  mocks: Mock[];
  mistakes: Mistake[];
  targets: Target[];
  groups: Group[];
  rooms: Room[];
  questions: Record<string, number>;
  settings: Settings;
  chat: ChatMessage[];
}

export type ViewKey =
  | 'planner'
  | 'timer'
  | 'syllabus'
  | 'mentor'
  | 'groups'
  | 'rooms'
  | 'mocks'
  | 'mistakes'
  | 'questions'
  | 'targets'
  | 'settings'
  | 'overview';
