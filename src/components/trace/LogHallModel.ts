/**
 * 文件：src/components/trace/LogHallModel.ts
 * 描述：日志大厅筛选参数解析与筛选 URL 生成纯函数，供页面编排和展示组件共同使用
 * 作者：张磊
 * 创建日期：2026-11-30
 * 修改记录：
 * - 2026-11-30: 从日志大厅页面提取筛选解析、游标校验与 URL 生成，行为与参数顺序不变
 */
import { ID_PATTERN, pickParam } from "@/lib/forms";
import type { LogSort } from "@/lib/logs";
import { parseSort } from "@/lib/sort-preference";
import { isTopicKey, type TopicKey } from "@/lib/topics";

export type LogHallSearchParams = {
  project?: string | string[];
  tag?: string | string[];
  topic?: string | string[];
  q?: string | string[];
  sort?: string | string[];
  cursor?: string | string[];
};

export type LogHallFilters = {
  projectFilter?: string;
  tagFilter?: string;
  topicFilter?: TopicKey;
  qFilter?: string;
  sortFilter: LogSort;
  cursor?: string;
};

export type LogHallHrefParams = {
  project?: string;
  tag?: string;
  topic?: string;
  q?: string;
  sort?: LogSort;
  cursor?: string;
};

// cursor 来自 URL：只接受库 id 形状（cuid 小写字母数字），非法值按首屏处理，
// 避免把脏值送进 Prisma 的 cursor
function parseCursor(value: string | undefined) {
  return value && ID_PATTERN.test(value) ? value : undefined;
}

export function parseLogHallFilters(params: LogHallSearchParams): LogHallFilters {
  const rawTopic = pickParam(params.topic);
  return {
    projectFilter: pickParam(params.project),
    tagFilter: pickParam(params.tag),
    // 主题 key 来自 URL：只接受 topics.ts 里登记的 8 个值，脏值按未筛选处理
    topicFilter: rawTopic && isTopicKey(rawTopic) ? rawTopic : undefined,
    qFilter: pickParam(params.q),
    // 排序只认两个值：不传 / 非法都回落 decided；proxy 已负责 cookie 偏好补写
    sortFilter: parseSort(pickParam(params.sort)),
    cursor: parseCursor(pickParam(params.cursor)),
  };
}

export function logsHref(params: LogHallHrefParams) {
  const search = new URLSearchParams();
  if (params.project) search.set("project", params.project);
  if (params.tag) search.set("tag", params.tag);
  if (params.topic) search.set("topic", params.topic);
  if (params.q) search.set("q", params.q);
  if (params.sort === "published") search.set("sort", "published");
  if (params.cursor) search.set("cursor", params.cursor);
  const query = search.toString();
  return query ? `/logs?${query}` : "/logs";
}

export function logsHrefWithSort(sort: LogSort, params: Omit<LogHallHrefParams, "sort">) {
  return logsHref({ ...params, sort });
}
