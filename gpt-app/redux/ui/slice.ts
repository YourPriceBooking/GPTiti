import { createSlice, isAnyOf, type PayloadAction } from "@reduxjs/toolkit";

import { loginUser, logoutUser, refreshUser } from "../auth/operations";
import { refreshError } from "../auth/slice";

interface UiState {
  isModalOpen: boolean;
  isCreateProjectModalOpen: boolean;
  activeProjectId: string | null;
  expandedSidebarProjects: Record<string, boolean>;
  sidebarShowAllProjects: boolean;
  sidebarShowAllChats: boolean;
  addChatsProjectId: string | null;
  focusMode: boolean;
  isSectionVisible: boolean;
  isOverlayOpen: boolean;
  hasFirstRequest: boolean;
  errorToast: { id: number; message: string } | null;
  nextToastId: number;
}

const initialState: UiState = {
  isModalOpen: false,
  isCreateProjectModalOpen: false,
  activeProjectId: null,
  expandedSidebarProjects: {},
  sidebarShowAllProjects: false,
  sidebarShowAllChats: false,
  addChatsProjectId: null,
  focusMode: false,
  isSectionVisible: true,
  isOverlayOpen: false,
  hasFirstRequest: false,
  errorToast: null,
  nextToastId: 0,
};

const uiSlice = createSlice({
  name: "ui",
  initialState,
  reducers: {
    toggleSidebarProject(state, { payload }: PayloadAction<string>) {
      if (state.expandedSidebarProjects[payload]) delete state.expandedSidebarProjects[payload];
      else state.expandedSidebarProjects[payload] = true;
    },
    toggleSidebarChatsList(state) {
      state.sidebarShowAllChats = !state.sidebarShowAllChats;
    },
    toggleSidebarProjectsList(state) {
      state.sidebarShowAllProjects = !state.sidebarShowAllProjects;
      if (!state.sidebarShowAllProjects) state.expandedSidebarProjects = {};
    },
    setIsModalOpen(state, { payload }: PayloadAction<boolean>) {
      state.isModalOpen = payload;
    },
    setIsCreateProjectModalOpen(state, { payload }: PayloadAction<boolean>) {
      state.isCreateProjectModalOpen = payload;
    },
    setActiveProjectId(state, { payload }: PayloadAction<string | null>) {
      state.activeProjectId = payload;
    },
    setAddChatsProjectId(state, { payload }: PayloadAction<string | null>) {
      state.addChatsProjectId = payload;
    },
    setFocusMode(state, { payload }: PayloadAction<boolean>) {
      state.focusMode = payload;
    },
    setIsSectionVisible(state, { payload }: PayloadAction<boolean>) {
      state.isSectionVisible = payload;
    },
    setIsOverlayOpen(state, { payload }: PayloadAction<boolean>) {
      state.isOverlayOpen = payload;
    },
    setHasFirstRequest(state, { payload }: PayloadAction<boolean>) {
      state.hasFirstRequest = payload;
    },
    showErrorToast(state, { payload }: PayloadAction<string>) {
      state.nextToastId += 1;
      state.errorToast = { id: state.nextToastId, message: payload };
    },
    hideErrorToast(state, { payload }: PayloadAction<number | undefined>) {
      if (payload !== undefined && state.errorToast?.id !== payload) return;
      state.errorToast = null;
    },
  },
  extraReducers: (builder) => {
    builder.addCase(logoutUser.fulfilled, (state) => {
      state.activeProjectId = null;
      state.addChatsProjectId = null;
      state.isModalOpen = false;
      state.isCreateProjectModalOpen = false;
      state.isOverlayOpen = false;
      state.hasFirstRequest = false;
    });
    builder.addMatcher(
      isAnyOf(loginUser.fulfilled, logoutUser.fulfilled, refreshError, refreshUser.rejected),
      (state) => {
        state.expandedSidebarProjects = {};
        state.sidebarShowAllProjects = false;
        state.sidebarShowAllChats = false;
      },
    );
  },
});

export const {
  toggleSidebarProject,
  toggleSidebarProjectsList,
  toggleSidebarChatsList,
  setIsModalOpen,
  setIsCreateProjectModalOpen,
  setActiveProjectId,
  setAddChatsProjectId,
  setFocusMode,
  setIsSectionVisible,
  setIsOverlayOpen,
  setHasFirstRequest,
  showErrorToast,
  hideErrorToast,
} = uiSlice.actions;

export const uiReducer = uiSlice.reducer;
