"use client";

import { useRouter } from "next/navigation";

import { useAppDispatch } from "@/redux/hooks";
import { requestGuideModel } from "@/redux/chat/slice";
import { getModelGroupAndItem } from "@/functions/getModelGroupAndItem";

export const useSelectModel = () => {
  const router = useRouter();
  const dispatch = useAppDispatch();

  return (model: string) => {
    const found = getModelGroupAndItem(model);
    if (!found) return;
    dispatch(requestGuideModel(model));
    router.push("/");
  };
};
