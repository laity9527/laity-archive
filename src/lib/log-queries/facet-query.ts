/**
 * 文件：src/lib/logs/facet-query.ts
 * 描述：日志大厅筛选项、标签索引与主题计数聚合查询
 * 作者：张磊
 * 创建日期：2026-11-30
 * 修改记录：
 * - 2026-11-30: Phase 3 从 logs.ts 原样提取聚合查询，保持各查询次数不变
 */
import { db } from "@/lib/db";
import {
  TOPICS,
  countTopics,
  topicsOfTags,
  type TopicKey,
} from "@/lib/topics";
import { buildLogWhere } from "./query-contract";

export type LogFacets = {
  projects: { slug: string; name: string; count: number }[];
  tags: string[];
  topics: { key: TopicKey; label: string; count: number }[];
};

/**
 * 大厅筛选项（O2）：只取 tags 与 project 两列，不碰正文。
 * 调用方：/logs 页面。
 * 排序固定（项目按名称、标签按拼音），保证同一数据每次渲染顺序一致。
 * B1 起在同一次查询的返回行上派生计数：项目计数与主题计数不额外查库。
 */
export async function getLogFacets(): Promise<LogFacets> {
  const rows = await db.trace.findMany({
    where: buildLogWhere({ requireOwner: true }),
    select: { tags: true, project: { select: { slug: true, name: true } } },
  });

  const projects = new Map<string, { name: string; count: number }>();
  const tags = new Set<string>();
  const topicCounts = new Map<TopicKey, number>();

  for (const row of rows) {
    const current = projects.get(row.project.slug);
    projects.set(row.project.slug, {
      name: row.project.name,
      count: (current?.count ?? 0) + 1,
    });

    for (const tag of row.tags) tags.add(tag);

    // 一条日志在同一主题里可能有多个标签，只计一次
    for (const key of topicsOfTags(row.tags)) {
      topicCounts.set(key, (topicCounts.get(key) ?? 0) + 1);
    }
  }

  return {
    projects: [...projects]
      .map(([slug, value]) => ({ slug, name: value.name, count: value.count }))
      .sort((a, b) => a.name.localeCompare(b.name, "zh-CN")),
    tags: [...tags].sort((a, b) => a.localeCompare(b, "zh-CN")),
    topics: TOPICS.map((topic) => ({
      key: topic.key,
      label: topic.label,
      count: topicCounts.get(topic.key) ?? 0,
    })),
  };
}

export type TagIndexEntry = { tag: string; count: number };
/**
 * 标签索引页（/tags）的唯一取数口：只取 tags 一列，按显示名聚合计数。
 * 排序固定「频次降序 → 名称升序（zh-CN）」，保证同一份数据每次渲染顺序一致。
 * 口径与大厅一致（isPublished + 有主行），不做 tagsKey 双轨（标签归一化留给 B4 迁移批）。
 */
export async function getTagIndex(): Promise<TagIndexEntry[]> {
  const rows = await db.trace.findMany({
    where: buildLogWhere({ requireOwner: true }),
    select: { tags: true },
  });

  const counts = new Map<string, number>();

  for (const row of rows) {
    for (const tag of row.tags) {
      counts.set(tag, (counts.get(tag) ?? 0) + 1);
    }
  }

  return [...counts]
    .map(([tag, count]) => ({ tag, count }))
    .sort((a, b) => b.count - a.count || a.tag.localeCompare(b.tag, "zh-CN"));
}

export type TopicCount = {
  key: TopicKey;
  label: string;
  count: number;
};

/**
 * 首页「按主题」的计数（B 阶段补充）：只取已发布日志的 tags 一列，
 * 与大厅的 getLogFacets 分开——首页不需要项目/标签全集，少算一点。
 * 一条日志在同一主题里只计一次，口径见 topics.ts 的 countTopics。
 */
export async function getTopicCounts(): Promise<TopicCount[]> {
  const rows = await db.trace.findMany({
    where: buildLogWhere({ requireOwner: true }),
    select: { tags: true },
  });

  const counts = countTopics(rows.map((row) => row.tags));

  return TOPICS.map((topic) => ({
    key: topic.key,
    label: topic.label,
    count: counts.get(topic.key) ?? 0,
  }));
}
