"use client";

import { useSelectedLayoutSegments } from "next/navigation";
import { Provider } from "react-redux";
import { PersistGate } from "redux-persist/integration/react";
import { GoogleOAuthProvider } from "@react-oauth/google";

import { store, persistor } from "@/redux/store";
import { env } from "@/lib/env";

import ReleaseMaintenance from "./ReleaseMaintenance";
import AuthBootstrap from "./AuthBootstrap";
import SessionExpiredModal from "./SessionExpiredModal";
import ErrorToast from "@/components/common/ErrorToast/ErrorToast";

export default function Providers({ children }: { children: React.ReactNode }) {
  const [section, page] = useSelectedLayoutSegments();
  if (section === "(marketing)" && page !== "sign-in") {
    return <Provider store={store}>{children}</Provider>;
  }

  return (
    <Provider store={store}>
      <PersistGate loading={null} persistor={persistor}>
        <GoogleOAuthProvider clientId={env.googleClientId}>
          <ReleaseMaintenance />
          <AuthBootstrap />
          {children}
          <SessionExpiredModal />
          <ErrorToast />
        </GoogleOAuthProvider>
      </PersistGate>
    </Provider>
  );
}
