import { StorageAdapter } from './storageAdapter';

// ==================== 类型定义 ====================

export interface FocusSession {
  id: string;
  date: string; // YYYY-MM-DD
  startTime: string; // ISO string
  endTime: string; // ISO string
  durationMinutes: number; // 实际完成的分钟数
  mode: 'focus' | 'break' | 'longBreak';
  completed: boolean; // 是否完整完成（非跳过/中断）
  classroomId?: string; // 所属班级（如果是在班级中学习）
}

export interface DailyFocusStats {
  date: string;
  totalFocusMinutes: number;
  completedSessions: number;
  totalSessions: number;
}

export interface ClassroomMember {
  userId: string;
  userName: string;
  avatar?: string;
  joinedAt: string;
  totalFocusMinutes: number;
  todayFocusMinutes: number;
  isOnline: boolean;
  role: 'owner' | 'admin' | 'member';
}

export interface Classroom {
  id: string;
  name: string;
  description: string;
  subject: string; // 学科/主题
  maxMembers: number;
  members: ClassroomMember[];
  createdAt: string;
  createdBy: string;
  inviteCode: string; // 6位邀请码
  totalFocusMinutes: number;
  todayFocusMinutes: number;
  isPublic: boolean;
}

export interface DeskMate {
  userId: string;
  userName: string;
  avatar?: string;
  matchedAt: string;
  classroomId: string;
  status: 'active' | 'ended';
  totalStudyMinutes: number;
}

export interface FocusConfig {
  focusDuration: number; // 分钟
  breakDuration: number;
  longBreakDuration: number;
  sessionsPerCycle: number;
}

// ==================== 存储Key ====================

const FOCUS_SESSIONS_KEY = '@focus_sessions';
const FOCUS_CONFIG_KEY = '@focus_config';
const CLASSROOMS_KEY = '@classrooms';
const DESK_MATES_KEY = '@desk_mates';
const USER_PROFILE_KEY = '@study_room_profile';

// ==================== 默认配置 ====================

const DEFAULT_FOCUS_CONFIG: FocusConfig = {
  focusDuration: 25,
  breakDuration: 5,
  longBreakDuration: 15,
  sessionsPerCycle: 4,
};

// 预设班级（用户可以看到并加入）
const PRESET_CLASSROOMS: Classroom[] = [
  {
    id: 'preset_1',
    name: '考研冲刺自习室',
    description: '一起冲刺考研，每日打卡互相监督！',
    subject: '考研',
    maxMembers: 30,
    members: [],
    createdAt: new Date().toISOString(),
    createdBy: 'system',
    inviteCode: 'KY2024',
    totalFocusMinutes: 0,
    todayFocusMinutes: 0,
    isPublic: true,
  },
  {
    id: 'preset_2',
    name: '雅思备考小组',
    description: '目标7分！听说读写全面攻克',
    subject: '英语',
    maxMembers: 20,
    members: [],
    createdAt: new Date().toISOString(),
    createdBy: 'system',
    inviteCode: 'IELTS7',
    totalFocusMinutes: 0,
    todayFocusMinutes: 0,
    isPublic: true,
  },
  {
    id: 'preset_3',
    name: '高考逆袭班',
    description: '乾坤未定，你我皆是黑马！',
    subject: '全科',
    maxMembers: 50,
    members: [],
    createdAt: new Date().toISOString(),
    createdBy: 'system',
    inviteCode: 'GK666',
    totalFocusMinutes: 0,
    todayFocusMinutes: 0,
    isPublic: true,
  },
  {
    id: 'preset_4',
    name: '编程学习小组',
    description: '从入门到精通，一起刷算法题',
    subject: '编程',
    maxMembers: 25,
    members: [],
    createdAt: new Date().toISOString(),
    createdBy: 'system',
    inviteCode: 'CODE42',
    totalFocusMinutes: 0,
    todayFocusMinutes: 0,
    isPublic: true,
  },
  {
    id: 'preset_5',
    name: 'CPA备考自习室',
    description: '会计/审计/财管，互相答疑',
    subject: '会计',
    maxMembers: 30,
    members: [],
    createdAt: new Date().toISOString(),
    createdBy: 'system',
    inviteCode: 'CPA001',
    totalFocusMinutes: 0,
    todayFocusMinutes: 0,
    isPublic: true,
  },
  {
    id: 'preset_6',
    name: '公考加油站',
    description: '行测+申论，每日刷题打卡',
    subject: '公考',
    maxMembers: 40,
    members: [],
    createdAt: new Date().toISOString(),
    createdBy: 'system',
    inviteCode: 'GK123',
    totalFocusMinutes: 0,
    todayFocusMinutes: 0,
    isPublic: true,
  },
];

// ==================== 用户档案 ====================

export interface StudyRoomUserProfile {
  userId: string;
  userName: string;
  avatar?: string;
  totalFocusMinutes: number;
  totalSessions: number;
  currentClassroomId?: string;
}

export const StudyRoomStorage = {
  // ==================== 番茄钟配置 ====================
  async getConfig(): Promise<FocusConfig> {
    try {
      const data = await StorageAdapter.getItem(FOCUS_CONFIG_KEY);
      if (data) return JSON.parse(data);
      return DEFAULT_FOCUS_CONFIG;
    } catch {
      return DEFAULT_FOCUS_CONFIG;
    }
  },

  async saveConfig(config: FocusConfig): Promise<void> {
    await StorageAdapter.setItem(FOCUS_CONFIG_KEY, JSON.stringify(config));
  },

  // ==================== 专注记录 ====================
  async getSessions(): Promise<FocusSession[]> {
    try {
      const data = await StorageAdapter.getItem(FOCUS_SESSIONS_KEY);
      if (data) return JSON.parse(data);
      return [];
    } catch {
      return [];
    }
  },

  async addSession(session: FocusSession): Promise<void> {
    const sessions = await this.getSessions();
    sessions.push(session);
    await StorageAdapter.setItem(FOCUS_SESSIONS_KEY, JSON.stringify(sessions));

    // 如果在班级中学习，更新班级数据
    if (session.classroomId) {
      await this.updateClassroomFocus(session.classroomId, session.durationMinutes);
    }
  },

  async getTodaySessions(): Promise<FocusSession[]> {
    const sessions = await this.getSessions();
    const today = new Date().toISOString().split('T')[0];
    return sessions.filter((s) => s.date === today);
  },

  async getTodayStats(): Promise<DailyFocusStats> {
    const todaySessions = await this.getTodaySessions();
    const focusSessions = todaySessions.filter((s) => s.mode === 'focus');
    const completed = focusSessions.filter((s) => s.completed);
    return {
      date: new Date().toISOString().split('T')[0],
      totalFocusMinutes: completed.reduce((sum, s) => sum + s.durationMinutes, 0),
      completedSessions: completed.length,
      totalSessions: focusSessions.length,
    };
  },

  async getWeeklyStats(): Promise<DailyFocusStats[]> {
    const sessions = await this.getSessions();
    const stats: DailyFocusStats[] = [];
    for (let i = 6; i >= 0; i--) {
      const date = new Date();
      date.setDate(date.getDate() - i);
      const dateStr = date.toISOString().split('T')[0];
      const daySessions = sessions.filter((s) => s.date === dateStr && s.mode === 'focus');
      const completed = daySessions.filter((s) => s.completed);
      stats.push({
        date: dateStr,
        totalFocusMinutes: completed.reduce((sum, s) => sum + s.durationMinutes, 0),
        completedSessions: completed.length,
        totalSessions: daySessions.length,
      });
    }
    return stats;
  },

  async getTotalStats(): Promise<{ totalMinutes: number; totalSessions: number; streakDays: number }> {
    const sessions = await this.getSessions();
    const focusSessions = sessions.filter((s) => s.mode === 'focus' && s.completed);
    const totalMinutes = focusSessions.reduce((sum, s) => sum + s.durationMinutes, 0);

    // 计算连续专注天数
    const dates = [...new Set(focusSessions.map((s) => s.date))].sort((a, b) => b.localeCompare(a));
    let streak = 0;
    const today = new Date().toISOString().split('T')[0];
    const yesterday = new Date(Date.now() - 86400000).toISOString().split('T')[0];

    if (dates[0] === today || dates[0] === yesterday) {
      streak = 1;
      for (let i = 1; i < dates.length; i++) {
        const prev = new Date(dates[i - 1]);
        const curr = new Date(dates[i]);
        const diff = (prev.getTime() - curr.getTime()) / 86400000;
        if (diff === 1) {
          streak++;
        } else {
          break;
        }
      }
    }

    return { totalMinutes, totalSessions: focusSessions.length, streakDays: streak };
  },

  // ==================== 用户档案 ====================
  async getUserProfile(): Promise<StudyRoomUserProfile> {
    try {
      const data = await StorageAdapter.getItem(USER_PROFILE_KEY);
      if (data) return JSON.parse(data);
      const defaultProfile: StudyRoomUserProfile = {
        userId: 'user_' + Date.now(),
        userName: '学霸' + Math.floor(Math.random() * 1000),
        totalFocusMinutes: 0,
        totalSessions: 0,
      };
      await StorageAdapter.setItem(USER_PROFILE_KEY, JSON.stringify(defaultProfile));
      return defaultProfile;
    } catch {
      return {
        userId: 'user_' + Date.now(),
        userName: '新同学',
        totalFocusMinutes: 0,
        totalSessions: 0,
      };
    }
  },

  async updateUserProfile(updates: Partial<StudyRoomUserProfile>): Promise<void> {
    const profile = await this.getUserProfile();
    Object.assign(profile, updates);
    await StorageAdapter.setItem(USER_PROFILE_KEY, JSON.stringify(profile));
  },

  // ==================== 班级管理 ====================
  async getClassrooms(): Promise<Classroom[]> {
    try {
      const data = await StorageAdapter.getItem(CLASSROOMS_KEY);
      if (data) {
        const saved = JSON.parse(data) as Classroom[];
        // 合并预设班级和用户创建的班级
        const allIds = new Set(saved.map((c) => c.id));
        const presets = PRESET_CLASSROOMS.filter((p) => !allIds.has(p.id));
        return [...presets, ...saved];
      }
      // 首次加载，返回预设班级
      await StorageAdapter.setItem(CLASSROOMS_KEY, JSON.stringify(PRESET_CLASSROOMS));
      return [...PRESET_CLASSROOMS];
    } catch {
      return [...PRESET_CLASSROOMS];
    }
  },

  async createClassroom(data: {
    name: string;
    description: string;
    subject: string;
    maxMembers: number;
    isPublic: boolean;
    creatorName: string;
    creatorId: string;
  }): Promise<Classroom> {
    const classrooms = await this.getClassrooms();
    const inviteCode = Math.random().toString(36).substring(2, 8).toUpperCase();
    const now = new Date().toISOString();

    const newClassroom: Classroom = {
      id: 'class_' + Date.now(),
      name: data.name,
      description: data.description,
      subject: data.subject,
      maxMembers: data.maxMembers,
      members: [
        {
          userId: data.creatorId,
          userName: data.creatorName,
          joinedAt: now,
          totalFocusMinutes: 0,
          todayFocusMinutes: 0,
          isOnline: true,
          role: 'owner',
        },
      ],
      createdAt: now,
      createdBy: data.creatorId,
      inviteCode,
      totalFocusMinutes: 0,
      todayFocusMinutes: 0,
      isPublic: data.isPublic,
    };

    classrooms.push(newClassroom);
    await StorageAdapter.setItem(CLASSROOMS_KEY, JSON.stringify(classrooms));
    return newClassroom;
  },

  async joinClassroom(inviteCode: string, user: { userId: string; userName: string }): Promise<Classroom | null> {
    const classrooms = await this.getClassrooms();
    const idx = classrooms.findIndex(
      (c) => c.inviteCode.toUpperCase() === inviteCode.toUpperCase(),
    );
    if (idx === -1) return null;

    const classroom = classrooms[idx];
    if (classroom.members.length >= classroom.maxMembers) return null;
    if (classroom.members.find((m) => m.userId === user.userId)) return classroom; // 已在班级中

    classroom.members.push({
      userId: user.userId,
      userName: user.userName,
      joinedAt: new Date().toISOString(),
      totalFocusMinutes: 0,
      todayFocusMinutes: 0,
      isOnline: true,
      role: 'member',
    });

    classrooms[idx] = classroom;
    await StorageAdapter.setItem(CLASSROOMS_KEY, JSON.stringify(classrooms));

    // 更新用户档案
    await this.updateUserProfile({ currentClassroomId: classroom.id });

    return classroom;
  },

  async leaveClassroom(classroomId: string, userId: string): Promise<void> {
    const classrooms = await this.getClassrooms();
    const idx = classrooms.findIndex((c) => c.id === classroomId);
    if (idx === -1) return;

    classrooms[idx].members = classrooms[idx].members.filter((m) => m.userId !== userId);
    await StorageAdapter.setItem(CLASSROOMS_KEY, JSON.stringify(classrooms));
    await this.updateUserProfile({ currentClassroomId: undefined });
  },

  async updateClassroomFocus(classroomId: string, minutes: number): Promise<void> {
    const classrooms = await this.getClassrooms();
    const idx = classrooms.findIndex((c) => c.id === classroomId);
    if (idx === -1) return;

    classrooms[idx].totalFocusMinutes += minutes;
    classrooms[idx].todayFocusMinutes += minutes;
    await StorageAdapter.setItem(CLASSROOMS_KEY, JSON.stringify(classrooms));
  },

  async getClassroomRanking(classroomId: string): Promise<ClassroomMember[]> {
    const classrooms = await this.getClassrooms();
    const classroom = classrooms.find((c) => c.id === classroomId);
    if (!classroom) return [];

    return [...classroom.members].sort(
      (a, b) => b.todayFocusMinutes - a.todayFocusMinutes,
    );
  },

  // ==================== 同桌系统 ====================
  async getDeskMates(): Promise<DeskMate[]> {
    try {
      const data = await StorageAdapter.getItem(DESK_MATES_KEY);
      if (data) return JSON.parse(data);
      return [];
    } catch {
      return [];
    }
  },

  async findDeskMate(classroomId: string, userId: string, userName: string): Promise<DeskMate | null> {
    const classrooms = await this.getClassrooms();
    const classroom = classrooms.find((c) => c.id === classroomId);
    if (!classroom) return null;

    // 排除自己，找学习时间最接近的成员
    const hasActiveMate = await this.hasActiveDeskMate(userId);
    const candidates = classroom.members.filter(
      (m) => m.userId !== userId && !hasActiveMate,
    );

    if (candidates.length === 0) return null;

    // 找专注时长最接近的
    const profile = await this.getUserProfile();
    const sorted = candidates.sort(
      (a, b) =>
        Math.abs(a.totalFocusMinutes - profile.totalFocusMinutes) -
        Math.abs(b.totalFocusMinutes - profile.totalFocusMinutes),
    );

    const mate = sorted[0];
    const deskMate: DeskMate = {
      userId: mate.userId,
      userName: mate.userName,
      avatar: mate.avatar,
      matchedAt: new Date().toISOString(),
      classroomId,
      status: 'active',
      totalStudyMinutes: 0,
    };

    const mates = await this.getDeskMates();
    mates.push(deskMate);
    await StorageAdapter.setItem(DESK_MATES_KEY, JSON.stringify(mates));

    return deskMate;
  },

  async hasActiveDeskMate(userId: string): Promise<boolean> {
    const mates = await this.getDeskMates();
    return mates.some((m) => m.userId === userId && m.status === 'active');
  },

  async endDeskMate(userId: string): Promise<void> {
    const mates = await this.getDeskMates();
    const updated = mates.map((m) =>
      m.userId === userId && m.status === 'active' ? { ...m, status: 'ended' as const } : m,
    );
    await StorageAdapter.setItem(DESK_MATES_KEY, JSON.stringify(updated));
  },
};
