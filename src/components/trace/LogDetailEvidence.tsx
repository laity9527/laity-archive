/**
 * 文件：src/components/trace/LogDetailEvidence.tsx
 * 描述：日志详情证据栏：移动正文内与桌面右栏共用同一组证据、核验 props，不承担数据查询
 * 作者：张磊
 * 创建日期：2026-11-30
 * 修改记录：
 * - 2026-11-30: 从日志详情页提取移动与桌面证据栏，保持 DOM、className 与叶子组件 props 原样
 */
import type { ComponentProps } from "react";
import type { Verdict } from "@prisma/client";
import { EvidencePanel } from "@/components/trace/Seal";
import { VerifyPanel } from "@/components/trace/VerifyPanel";

export type LogDetailEvidenceData = {
  contentHash: string;
  publishedAt: Date;
  version?: number;
  hashVersion?: number;
  gitSha?: string | null;
  gitTag?: string | null;
  verdict?: Verdict;
};

export type LogDetailEvidenceProps = {
  evidence: LogDetailEvidenceData;
  log: {
    sourceCommitSha?: string | null;
    project: { repoUrl?: string | null };
  };
  view: { title: string };
  logPath: string;
  versionNumbers: number[];
  verify: ComponentProps<typeof VerifyPanel> | null;
};

export function LogDetailMobileEvidence({
  evidence,
  log,
  view,
  logPath,
  versionNumbers,
  verify,
}: LogDetailEvidenceProps) {
  return (
    <div className="mt-8 lg:hidden print:hidden">
      <EvidencePanel
        variant="mobile"
        contentHash={evidence.contentHash}
        publishedAt={evidence.publishedAt}
        sourceCommitSha={log.sourceCommitSha}
        repoUrl={log.project.repoUrl}
        title={view.title}
        path={logPath}
        version={evidence.version}
        hashVersion={evidence.hashVersion}
        gitSha={evidence.gitSha}
        gitTag={evidence.gitTag}
        verdict={evidence.verdict}
        versions={versionNumbers}
      />
      {verify && (
        <div className="mt-4">
          <VerifyPanel {...verify} />
        </div>
      )}
    </div>
  );
}

export function LogDetailRailEvidence({
  evidence,
  log,
  view,
  logPath,
  versionNumbers,
  verify,
}: LogDetailEvidenceProps) {
  return (
    <>
      <EvidencePanel
        contentHash={evidence.contentHash}
        publishedAt={evidence.publishedAt}
        sourceCommitSha={log.sourceCommitSha}
        repoUrl={log.project.repoUrl}
        title={view.title}
        path={logPath}
        version={evidence.version}
        hashVersion={evidence.hashVersion}
        gitSha={evidence.gitSha}
        gitTag={evidence.gitTag}
        verdict={evidence.verdict}
        versions={versionNumbers}
      />
      {verify && (
        <div className="mt-4">
          <VerifyPanel {...verify} />
        </div>
      )}
    </>
  );
}
