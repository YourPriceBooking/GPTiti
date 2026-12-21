import React from "react";

import Image from "next/image";
import Link from "next/link";

import ModelGptitiTitleWithIcon from "@/components/ModelGptitiTitleWithIcon/ModelGptitiTitleWithIcon";
import LoginModal from "@/components/HomePage/common/LoginModal/LoginModal";
import { SIDEBAR_TOOLTIP_DELAY_MS } from "@/components/common/ActionTooltip/ActionTooltip";
import TokenBalanceLink from "@/components/common/TokenBalanceLink/TokenBalanceLink";
import SendTokensButton from "@/components/SendTokensButton/SendTokensButton";

import { effortCostLabel, effortExampleTiti, requestCostLabel } from "@/config/modelPricing.config";
import { useChatCatalog } from "@/hooks/useChatCatalog";
import { useModelSwitch } from "@/hooks/useModelSwitch";
import { chatLocale } from "@/lib/chat/reasoning";

import { useAppSelector } from "@/redux/hooks";
import { selectBalance } from "@/redux/tokens/selectors";
import { selectIsLoggedIn } from "@/redux/auth/selectors";

import { SectionGptTokensProps } from "@/types/types";

import styles from "./SectionGptTokens.module.css";
import userStyles from "@/components/HomePage/LeftSide/SectionGptUser/SectionGptUser.module.css";

export default function SectionGptTokens(props: SectionGptTokensProps) {
  const { modelRef, selectedModel, setIsModalOpen } = props;
  const balance = useAppSelector(selectBalance);
  const isLoggedIn = useAppSelector(selectIsLoggedIn);
  const [isLoginOpen, setIsLoginOpen] = React.useState(false);
  const catalog = useChatCatalog();
  const { modelId, effort, blocked, textLength, imageCount } = useModelSwitch();

  function costLabel() {
    if (blocked || !catalog.ids.includes(selectedModel)) return null;
    if (!catalog.modelSwitchEnabled) return `${requestCostLabel(selectedModel)} per request*`;
    if (modelId !== selectedModel || !effort) return null;
    const amount = effortExampleTiti(selectedModel, effort, textLength, imageCount);
    return amount === null ? null : effortCostLabel(effort, amount, chatLocale());
  }

  const estimate = costLabel();
  return (
    <section className={styles.gptTokens}>
      <article>
        <ModelGptitiTitleWithIcon
          modelRef={modelRef}
          selectedModel={selectedModel}
          setIsModalOpen={setIsModalOpen}
        />
        {estimate && <p className={styles.paragraph}>{estimate}</p>}
      </article>

      {isLoggedIn ? (
        <article className={styles.gptBalance}>
          <h2 className={styles.title2}>Balance</h2>
          <TokenBalanceLink balance={balance} hoverDelayMs={SIDEBAR_TOOLTIP_DELAY_MS} />
        </article>
      ) : (
        <button
          className={userStyles.loginBtn}
          onClick={() => setIsLoginOpen(true)}
        >
          <span className={userStyles.loginBtnSpan}>
            <span
              style={{
                fontSize: "28px",
                fontWeight: "700",
                marginRight: "8px",
                lineHeight: "28px",
              }}
            >
              G
            </span>
            Continue in with Google
          </span>
        </button>
      )}

      <LoginModal open={isLoginOpen} onClose={() => setIsLoginOpen(false)} />

      <div className={styles.btnContainer}>
        <Link href="/top-up-your-tokens" className={styles.topUpLink}>
          <span className={styles.btn}>
            <div className={styles.iconWrapper}>
              <Image
                width={24}
                height={24}
                src="/icons/circle-icon.svg"
                alt="circle-icon"
              />
            </div>
            <span className={styles.btnSpan1}>Top up tokens</span>
          </span>
        </Link>
        <SendTokensButton className={styles.sendButton} hoverDelayMs={SIDEBAR_TOOLTIP_DELAY_MS}>
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M21 3 3 10.5l7.5 2L13 20 21 3Zm-10.5 9.5L21 3" />
          </svg>
          <span>Send tokens</span>
        </SendTokensButton>
      </div>
    </section>
  );
}
