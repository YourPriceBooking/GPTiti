"use client";

import { useEffect } from "react";

import { useMaintenance } from "@/lib/release/useMaintenance";
import { runSingleFlightRefresh } from "@/lib/authSession";
import { refreshUser } from "@/redux/auth/operations";
import {
  selectAccessTokenReady,
  selectIsLoggedIn,
} from "@/redux/auth/selectors";
import { useAppDispatch, useAppSelector } from "@/redux/hooks";

export default function AuthBootstrap() {
  const dispatch = useAppDispatch();
  const paused = useMaintenance();
  const isLoggedIn = useAppSelector(selectIsLoggedIn);
  const accessTokenReady = useAppSelector(selectAccessTokenReady);

  useEffect(() => {
    if (paused || !isLoggedIn || accessTokenReady) return;

    runSingleFlightRefresh(() => dispatch(refreshUser()).unwrap()).catch(
      () => {},
    );
  }, [isLoggedIn, accessTokenReady, dispatch, paused]);

  return null;
}
