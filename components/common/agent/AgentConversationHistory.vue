<!--
  AgentConversationHistory：对话历史通用面板（framework 通用件）。

  能力：按 agentKey 列历史对话；支持置顶/重命名/删除、移动到项目（文件夹）、
  项目新建/重命名/删除；项目按项目内对话最近活跃时间排序，未分组对话进「最近」。
  刷新为事件驱动（focus/visibility/refreshKey 触发，无定时轮询）。
  纯框架件：零业务常量；宿主只负责传 agentKey 与打开会话后的业务动作。
-->
<template>
  <div class="agent-hist">
    <!-- 项目（对话文件夹） -->
    <div class="agent-hist__projects">
      <div class="agent-hist__sec-head">
        <span>项目</span>
        <button
          type="button"
          class="agent-hist__sec-add"
          title="新建项目"
          @click="startCreateFolder"
        >
          <PlusOutlined />
        </button>
      </div>
      <div
        v-if="histLoading && !history.length && !folders.length"
        class="agent-hist__hint"
      >
        加载中…
      </div>
      <template v-else-if="sortedFolders.length">
        <div
          v-for="f in sortedFolders"
          :key="f.folderId"
          class="agent-hist__folder"
        >
          <div
            class="agent-hist__folder-row"
            :class="{ 'is-open': !isCollapsed(f.folderId) }"
          >
            <button
              type="button"
              class="agent-hist__folder-main"
              :title="f.name"
              @click="toggleFolder(f)"
            >
              <FolderOpenOutlined
                v-if="!isCollapsed(f.folderId)"
                class="agent-hist__folder-icon"
              />
              <FolderOutlined
                v-else
                class="agent-hist__folder-icon"
              />
              <span class="agent-hist__folder-name">{{ f.name }}</span>
              <span
                v-if="folderConvs(f.folderId).length"
                class="agent-hist__folder-count"
              >{{ folderConvs(f.folderId).length }}</span>
            </button>
            <span class="agent-hist__conv-actions agent-hist__folder-actions">
              <a-dropdown :trigger="['click']" placement="bottomRight">
                <button
                  type="button"
                  class="agent-hist__conv-act"
                  title="更多"
                  @click.stop
                >
                  <EllipsisOutlined />
                </button>
                <template #overlay>
                  <a-menu @click="(info) => onFolderMenu(String(info.key), f)">
                    <a-menu-item key="rename">
                      <EditOutlined /> 重命名项目
                    </a-menu-item>
                    <a-menu-item key="delete" danger>
                      <DeleteOutlined /> 删除项目
                    </a-menu-item>
                  </a-menu>
                </template>
              </a-dropdown>
            </span>
          </div>
          <div
            v-if="!isCollapsed(f.folderId)"
            class="agent-hist__folder-convs"
          >
            <template v-if="folderConvs(f.folderId).length">
              <div
                v-for="c in folderConvs(f.folderId)"
                :key="c.conversationId"
                class="agent-hist__conv-row"
                :class="{
                  'agent-hist__conv-row--on': innerActive === c.conversationId,
                  'agent-hist__conv-row--pinned': c.pinned
                }"
              >
                <button
                  type="button"
                  class="agent-hist__conv"
                  :class="{ 'agent-hist__conv--on': innerActive === c.conversationId }"
                  :title="c.title"
                  @click="openConversation(c)"
                >
                  <PushpinFilled
                    v-if="c.pinned"
                    class="agent-hist__conv-pin"
                  />
                  <span class="agent-hist__conv-title">{{ c.title }}</span>
                </button>
                <span class="agent-hist__conv-actions">
                  <a-dropdown :trigger="['click']" placement="bottomRight">
                    <button
                      type="button"
                      class="agent-hist__conv-act"
                      :class="{ 'is-on': c.pinned }"
                      title="更多"
                      @click.stop
                    >
                      <EllipsisOutlined />
                    </button>
                    <template #overlay>
                      <a-menu @click="(info) => onConvMenu(String(info.key), c)">
                        <a-menu-item key="pin">
                          <PushpinFilled v-if="c.pinned" />
                          <PushpinOutlined v-else />
                          {{ c.pinned ? '取消置顶' : '置顶' }}
                        </a-menu-item>
                        <a-menu-item key="move">
                          <FolderOutlined /> 移动到项目
                        </a-menu-item>
                        <a-menu-item key="rename">
                          <EditOutlined /> 重命名
                        </a-menu-item>
                        <a-menu-divider />
                        <a-menu-item key="delete" danger>
                          <DeleteOutlined /> 删除
                        </a-menu-item>
                      </a-menu>
                    </template>
                  </a-dropdown>
                </span>
              </div>
            </template>
            <div
              v-else
              class="agent-hist__hint agent-hist__hint--indent"
            >
              暂无对话
            </div>
          </div>
        </div>
      </template>
      <div
        v-else
        class="agent-hist__hint"
      >
        还没有项目
      </div>
    </div>

    <!-- 最近（未分组对话） -->
    <div class="agent-hist__recent">
      <div class="agent-hist__hist-head">
        最近
      </div>
      <div
        v-if="histLoading && !history.length && !folders.length"
        class="agent-hist__hint"
      >
        加载中…
      </div>
      <template v-else-if="ungroupedConvs.length">
        <div
          v-for="c in ungroupedConvs"
          :key="c.conversationId"
          class="agent-hist__conv-row"
          :class="{
            'agent-hist__conv-row--on': innerActive === c.conversationId,
            'agent-hist__conv-row--pinned': c.pinned
          }"
        >
          <button
            type="button"
            class="agent-hist__conv"
            :class="{ 'agent-hist__conv--on': innerActive === c.conversationId }"
            :title="c.title"
            @click="openConversation(c)"
          >
            <PushpinFilled
              v-if="c.pinned"
              class="agent-hist__conv-pin"
            />
            <span class="agent-hist__conv-title">{{ c.title }}</span>
          </button>
          <span class="agent-hist__conv-actions">
            <a-dropdown :trigger="['click']" placement="bottomRight">
              <button
                type="button"
                class="agent-hist__conv-act"
                :class="{ 'is-on': c.pinned }"
                title="更多"
                @click.stop
              >
                <EllipsisOutlined />
              </button>
              <template #overlay>
                <a-menu @click="(info) => onConvMenu(String(info.key), c)">
                  <a-menu-item key="pin">
                    <PushpinFilled v-if="c.pinned" />
                    <PushpinOutlined v-else />
                    {{ c.pinned ? '取消置顶' : '置顶' }}
                  </a-menu-item>
                  <a-menu-item key="move">
                    <FolderOutlined /> 移动到项目
                  </a-menu-item>
                  <a-menu-item key="rename">
                    <EditOutlined /> 重命名
                  </a-menu-item>
                  <a-menu-divider />
                  <a-menu-item key="delete" danger>
                    <DeleteOutlined /> 删除
                  </a-menu-item>
                </a-menu>
              </template>
            </a-dropdown>
          </span>
        </div>
      </template>
      <div
        v-else
        class="agent-hist__hint"
      >
        暂无历史问答
      </div>
    </div>

    <a-modal
      v-model:open="renameOpen"
      title="重命名对话"
      ok-text="保存"
      cancel-text="取消"
      :confirm-loading="renameSaving"
      @ok="submitRename"
    >
      <a-input
        v-model:value="renameText"
        :max-length="50"
        show-count
        placeholder="输入对话标题"
        @press-enter="submitRename"
      />
    </a-modal>

    <a-modal
      v-model:open="folderOpen"
      :title="folderMode === 'create' ? '新建项目' : '重命名项目'"
      :ok-text="folderMode === 'create' ? '创建' : '保存'"
      cancel-text="取消"
      :confirm-loading="folderSaving"
      @ok="submitFolder"
    >
      <a-input
        v-model:value="folderText"
        :max-length="30"
        show-count
        placeholder="输入项目名称"
        @press-enter="submitFolder"
      />
    </a-modal>

    <a-modal
      v-model:open="moveOpen"
      title="移动到项目"
      ok-text="移动"
      cancel-text="取消"
      :confirm-loading="moveSaving"
      @ok="submitMove"
    >
      <a-radio-group
        v-model:value="moveFolderId"
        class="agent-hist__move-group"
      >
        <a-radio value="">
          未分组
        </a-radio>
        <a-radio
          v-for="f in folders"
          :key="f.folderId"
          :value="f.folderId"
        >
          {{ f.name }}
        </a-radio>
      </a-radio-group>
    </a-modal>
  </div>
</template>

<script lang="ts" setup>
import {
  DeleteOutlined, EditOutlined, EllipsisOutlined, FolderOpenOutlined, FolderOutlined, PlusOutlined,
  PushpinFilled, PushpinOutlined
} from '@ant-design/icons-vue'
import { message, Modal } from 'ant-design-vue'
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'

import type { AgentConversationHistoryFolder, AgentConversationHistoryItem } from './types'

import {
  assignConversationFolder, createConversationFolder, deleteConversation, deleteConversationFolder,
  listConversationFolders, listConversations, pinConversation, renameConversation, renameConversationFolder
} from '@/framework/apis/agent'


const props = withDefaults(defineProps<{
  /** agent 注册键（历史按它过滤；缺省聚合全部 agent） */
  agentKey?: string
  /** 当前打开的历史对话 id（受控高亮；同时支持组件内点击后自行更新） */
  activeId?: string | null
  /** 宿主刷新信号（如新会话发起/收口后自增），变化即静默重拉 */
  refreshKey?: string | number
  /** 最多展示条数（缺省 0=不限） */
  limit?: number
  /** 窗口聚焦/可见性切换时是否静默重拉（缺省 true；宿主非当前页可关） */
  autoRefresh?: boolean
}>(), {
  agentKey: undefined,
  activeId: null,
  refreshKey: undefined,
  limit: 0,
  autoRefresh: true
})

const emit = defineEmits<{
  /** 选中一条历史对话 */
  (e: 'select', item: AgentConversationHistoryItem): void
  /** 高亮对话 id 变化（选中/删除当前打开项） */
  (e: 'update:activeId', id: string | null): void
  /** 删除了一条历史对话；wasActive＝是否当前打开项 */
  (e: 'deleted', item: AgentConversationHistoryItem, wasActive: boolean): void
  /** 任一列表/项目变更后 */
  (e: 'changed'): void
}>()

const history = ref<AgentConversationHistoryItem[]>([])
const folders = ref<AgentConversationHistoryFolder[]>([])
const histLoading = ref(false)
const innerActive = ref<string | null>(props.activeId ?? null)
const collapsedFolders = ref<Record<string, boolean>>({})
let lastHistoryKey = ''
let pendingReload = false

watch(() => props.activeId, (id) => {
  innerActive.value = id ?? null
})

const sortHistory = (list: AgentConversationHistoryItem[]) => [...list].sort((a, b) => {
  if (!!a.pinned !== !!b.pinned) return a.pinned ? -1 : 1
  return (b.updateTime || 0) - (a.updateTime || 0)
})

const convsByFolder = computed(() => {
  const map = new Map<string, AgentConversationHistoryItem[]>()
  for (const c of history.value) {
    if (!c.folderId) continue
    const list = map.get(c.folderId) || []
    list.push(c)
    map.set(c.folderId, list)
  }
  return map
})

const folderConvs = (folderId: string) => convsByFolder.value.get(folderId) || []

const ungroupedConvs = computed(() => history.value.filter(c => !c.folderId))

/** 项目活跃时间＝项目内对话最近 updateTime；空项目用创建时间兜底 */
const folderActivity = (folder: AgentConversationHistoryFolder) => {
  const list = convsByFolder.value.get(folder.folderId) || []
  if (list.length) {
    return list.reduce((max, c) => Math.max(max, c.updateTime || 0), 0) || folder.createTime || 0
  }
  return folder.createTime || 0
}

const sortedFolders = computed(() =>
  [...folders.value].sort((a, b) => folderActivity(b) - folderActivity(a)))

const isCollapsed = (folderId: string) => !!collapsedFolders.value[folderId]
const toggleFolder = (folder: AgentConversationHistoryFolder) => {
  collapsedFolders.value = {
    ...collapsedFolders.value,
    [folder.folderId]: !collapsedFolders.value[folder.folderId]
  }
}

const syncHistoryKey = () => {
  lastHistoryKey = JSON.stringify([history.value, folders.value])
}

/** 历史＋项目自拉：挂载/宿主刷新信号/窗口聚焦触发，无定时轮询 */
const loadHistory = async (silent = false) => {
  if (histLoading.value) {
    if (silent) pendingReload = true
    return
  }
  if (!silent) histLoading.value = true
  try {
    const [convResp, folderResp] = await Promise.all([
      listConversations(props.agentKey).catch(() => null),
      listConversationFolders().catch(() => null)
    ])
    let convNext = history.value
    let folderNext = folders.value
    if (convResp) {
      const list = ((convResp as any)?.payload as any[] | undefined) || []
      let mapped = sortHistory(list
        .filter(c => c?.conversationId)
        .map(c => ({
          conversationId: String(c.conversationId),
          title: c.title || '（无标题）',
          updateTime: c.updateTime ?? c.createTime ?? 0,
          pinned: c.pinned === true,
          folderId: typeof c.folderId === 'string' && c.folderId ? c.folderId : null,
          messageCount: typeof c.messageCount === 'number' ? c.messageCount : null
        })))
      if (props.limit > 0) mapped = mapped.slice(0, props.limit)
      convNext = mapped
    }
    if (folderResp) {
      const list = ((folderResp as any)?.payload as any[] | undefined) || []
      folderNext = list
        .filter(f => f?.folderId)
        .map(f => ({
          folderId: String(f.folderId),
          name: f.name || '未命名项目',
          createTime: f.createTime ?? 0
        }))
    }
    const nextKey = JSON.stringify([convNext, folderNext])
    if (nextKey !== lastHistoryKey) {
      lastHistoryKey = nextKey
      history.value = convNext
      folders.value = folderNext
    }
  } catch {
    // 历史与项目是增强项：失败保持已有列表
  } finally {
    if (!silent) histLoading.value = false
    if (pendingReload) {
      pendingReload = false
      void loadHistory(true)
    }
  }
}

const openConversation = (item: AgentConversationHistoryItem) => {
  innerActive.value = item.conversationId
  emit('update:activeId', item.conversationId)
  emit('select', item)
}

/** 置顶 / 取消置顶（失败回滚由重新拉取兜底） */
const togglePin = async (c: AgentConversationHistoryItem) => {
  const next = !c.pinned
  try {
    await pinConversation(c.conversationId, next)
    c.pinned = next
    history.value = sortHistory([...history.value])
    syncHistoryKey()
    emit('changed')
    message.success(next ? '已置顶（不会被到期清理）' : '已取消置顶')
  } catch (e: any) {
    message.error(e?.message || '操作失败，请稍后重试')
  }
}

/** 重命名对话弹窗 */
const renameOpen = ref(false)
const renameTarget = ref<AgentConversationHistoryItem | null>(null)
const renameText = ref('')
const renameSaving = ref(false)

const startRename = (c: AgentConversationHistoryItem) => {
  renameTarget.value = c
  renameText.value = c.title || ''
  renameOpen.value = true
}

const submitRename = async () => {
  const c = renameTarget.value
  const text = renameText.value.trim()
  if (!c) return
  if (!text) {
    message.warning('标题不能为空')
    return
  }
  if (renameSaving.value) return
  renameSaving.value = true
  try {
    await renameConversation(c.conversationId, text)
    c.title = text
    syncHistoryKey()
    emit('changed')
    renameOpen.value = false
    message.success('已重命名')
  } catch (e: any) {
    message.error(e?.message || '重命名失败')
  } finally {
    renameSaving.value = false
  }
}

/** 删除历史（确认后调后端，删除当前打开的对话则清空高亮并通知宿主） */
const removeConversation = (c: AgentConversationHistoryItem) => {
  Modal.confirm({
    title: '删除历史对话',
    content: `「${c.title}」删除后不可恢复，是否继续？`,
    okText: '删除',
    okType: 'danger',
    cancelText: '取消',
    onOk: async () => {
      try {
        await deleteConversation(c.conversationId)
        history.value = history.value.filter(item => item.conversationId !== c.conversationId)
        syncHistoryKey()
        const wasActive = innerActive.value === c.conversationId
        if (wasActive) {
          innerActive.value = null
          emit('update:activeId', null)
        }
        emit('deleted', c, wasActive)
        emit('changed')
        message.success('已删除')
      } catch (e: any) {
        message.error(e?.message || '删除失败，请稍后重试')
      }
    }
  })
}

/** 项目新建 / 重命名弹窗 */
const folderOpen = ref(false)
const folderMode = ref<'create' | 'rename'>('create')
const folderTarget = ref<AgentConversationHistoryFolder | null>(null)
const folderText = ref('')
const folderSaving = ref(false)

const startCreateFolder = () => {
  folderMode.value = 'create'
  folderTarget.value = null
  folderText.value = ''
  folderOpen.value = true
}

const startRenameFolder = (f: AgentConversationHistoryFolder) => {
  folderMode.value = 'rename'
  folderTarget.value = f
  folderText.value = f.name
  folderOpen.value = true
}

const submitFolder = async () => {
  const text = folderText.value.trim()
  if (!text) {
    message.warning('项目名称不能为空')
    return
  }
  if (folderSaving.value) return
  folderSaving.value = true
  try {
    if (folderMode.value === 'create') {
      const resp: any = await createConversationFolder(text)
      const created = resp?.payload
      if (created?.folderId) {
        folders.value = [...folders.value, {
          folderId: String(created.folderId),
          name: created.name || text,
          createTime: created.createTime ?? Date.now()
        }]
      } else {
        void loadHistory(true)
      }
      message.success('项目已创建')
    } else {
      const target = folderTarget.value
      if (!target) return
      await renameConversationFolder(target.folderId, text)
      folders.value = folders.value.map(f => (f.folderId === target.folderId ? { ...f, name: text } : f))
      message.success('项目已重命名')
    }
    syncHistoryKey()
    emit('changed')
    folderOpen.value = false
  } catch (e: any) {
    message.error(e?.message || (folderMode.value === 'create' ? '创建项目失败' : '重命名失败'))
  } finally {
    folderSaving.value = false
  }
}

/** 删除项目：只移出对话，不删除对话 */
const removeFolder = (f: AgentConversationHistoryFolder) => {
  Modal.confirm({
    title: '删除项目',
    content: `删除项目「${f.name}」后，其中的对话会移到「最近」，不会删除对话，是否继续？`,
    okText: '删除',
    okType: 'danger',
    cancelText: '取消',
    onOk: async () => {
      try {
        await deleteConversationFolder(f.folderId)
        folders.value = folders.value.filter(item => item.folderId !== f.folderId)
        history.value = history.value.map(c => (c.folderId === f.folderId ? { ...c, folderId: null } : c))
        syncHistoryKey()
        emit('changed')
        message.success('项目已删除')
      } catch (e: any) {
        message.error(e?.message || '删除项目失败')
      }
    }
  })
}

/** 移动对话到项目 */
const moveOpen = ref(false)
const moveTarget = ref<AgentConversationHistoryItem | null>(null)
const moveFolderId = ref('')
const moveSaving = ref(false)

const openMove = (c: AgentConversationHistoryItem) => {
  moveTarget.value = c
  moveFolderId.value = c.folderId || ''
  moveOpen.value = true
}

/** 「更多」下拉菜单分发：对话项 */
const onConvMenu = (key: string, c: AgentConversationHistoryItem) => {
  if (key === 'pin') void togglePin(c)
  else if (key === 'move') openMove(c)
  else if (key === 'rename') startRename(c)
  else if (key === 'delete') removeConversation(c)
}

/** 「更多」下拉菜单分发：项目（文件夹）项 */
const onFolderMenu = (key: string, f: AgentConversationHistoryFolder) => {
  if (key === 'rename') startRenameFolder(f)
  else if (key === 'delete') void removeFolder(f)
}

const submitMove = async () => {
  const c = moveTarget.value
  if (!c || moveSaving.value) return
  const targetId = moveFolderId.value || null
  if ((c.folderId || null) === targetId) {
    moveOpen.value = false
    return
  }
  moveSaving.value = true
  try {
    await assignConversationFolder(c.conversationId, targetId)
    c.folderId = targetId
    history.value = [...history.value]
    syncHistoryKey()
    emit('changed')
    moveOpen.value = false
    message.success(targetId ? '已移动到项目' : '已移出项目')
  } catch (e: any) {
    message.error(e?.message || '移动失败')
  } finally {
    moveSaving.value = false
  }
}

const onWindowFocus = () => {
  if (props.autoRefresh) void loadHistory(true)
}
const onVisibilityChange = () => {
  if (props.autoRefresh && !document.hidden) void loadHistory(true)
}

watch(() => props.agentKey, () => {
  history.value = []
  folders.value = []
  lastHistoryKey = ''
  void loadHistory()
})
watch(() => props.refreshKey, () => { void loadHistory(true) })

onMounted(() => {
  void loadHistory()
  window.addEventListener('focus', onWindowFocus)
  document.addEventListener('visibilitychange', onVisibilityChange)
})
onBeforeUnmount(() => {
  window.removeEventListener('focus', onWindowFocus)
  document.removeEventListener('visibilitychange', onVisibilityChange)
})

defineExpose({
  /** 宿主显式刷新（新会话发起/删除当前会话等场景） */
  reload: (silent = false) => loadHistory(silent),
  history: () => history.value,
  folders: () => folders.value
})
</script>

<style scoped>
.agent-hist {
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

/* ---- 项目（对话文件夹） ---- */
.agent-hist__projects {
  flex: none;
  max-height: 46%;
  display: flex;
  flex-direction: column;
  margin-top: 10px;
  padding-top: 10px;
  border-top: 1px solid var(--cf-border);
  overflow-y: auto;
}

.agent-hist__sec-head,
.agent-hist__hist-head {
  flex: none;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 6px 6px 12px;
  color: var(--cf-sub);
  font-size: 13px;
}

.agent-hist__sec-add {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 24px;
  height: 24px;
  border: none;
  border-radius: 6px;
  background: none;
  color: var(--cf-sub);
  font-size: 13px;
  cursor: pointer;
}

.agent-hist__sec-add:hover {
  background: var(--cf-hover);
  color: var(--cf-blue);
}

.agent-hist__folder {
  flex: none;
}

.agent-hist__folder-row {
  position: relative;
  display: flex;
  align-items: flex-start;
  border-radius: 6px;
}

.agent-hist__folder-row:hover {
  background: var(--cf-hover);
}

.agent-hist__folder-main {
  flex: 1;
  min-width: 0;
  display: flex;
  align-items: center;
  gap: 7px;
  padding: 8px 34px 8px 10px;
  border: none;
  border-radius: 6px;
  background: none;
  color: var(--cf-text);
  font-size: 14px;
  font-weight: 500;
  line-height: 1.45;
  text-align: left;
  cursor: pointer;
}

.agent-hist__folder-icon {
  flex: none;
  color: var(--cf-blue);
  font-size: 15px;
}

.agent-hist__folder-name {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.agent-hist__folder-count {
  flex: none;
  color: var(--cf-sub);
  font-size: 12px;
  font-weight: 400;
}

.agent-hist__folder-actions {
  display: none;
  position: absolute;
  top: 6px;
  right: 6px;
  gap: 1px;
  padding-left: 12px;
  border-radius: 5px;
  background: linear-gradient(90deg, transparent, var(--cf-hover) 16px);
}

.agent-hist__folder-row:hover .agent-hist__folder-actions,
.agent-hist__folder-row:focus-within .agent-hist__folder-actions {
  display: inline-flex;
}

.agent-hist__folder-convs {
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding-left: 14px;
}

/* ---- 最近（未分组历史） ---- */
.agent-hist__recent {
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
  gap: 2px;
  margin-top: 10px;
  padding-top: 10px;
  border-top: 1px solid var(--cf-border);
  overflow-y: auto;
}

.agent-hist__conv-row {
  position: relative;
  flex: none;
  display: flex;
  align-items: flex-start;
  border-radius: 6px;
}

.agent-hist__conv-row:hover {
  background: var(--cf-hover);
}

.agent-hist__conv-row--on {
  background: #eef4ff;
}

.agent-hist__conv {
  flex: 1;
  min-width: 0;
  display: flex;
  align-items: flex-start;
  gap: 4px;
  padding: 9px 34px 9px 10px;
  border: none;
  border-radius: 6px;
  background: none;
  color: var(--cf-text);
  font-size: 15px;
  line-height: 1.5;
  text-align: left;
  cursor: pointer;
}

.agent-hist__folder-convs .agent-hist__conv {
  padding-left: 8px;
}

.agent-hist__conv:hover {
  background: transparent;
}

.agent-hist__conv--on {
  color: var(--cf-blue);
  font-weight: 600;
}

.agent-hist__conv-pin {
  flex: none;
  margin-top: 4px;
  font-size: 11px;
  color: var(--cf-blue);
}

.agent-hist__conv-title {
  flex: 1;
  min-width: 0;
  display: -webkit-box;
  overflow: hidden;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  word-break: break-all;
}

.agent-hist__conv-actions {
  display: none;
  position: absolute;
  top: 7px;
  right: 6px;
  gap: 1px;
  padding-left: 12px;
  border-radius: 5px;
  background: linear-gradient(90deg, transparent, var(--cf-hover) 16px);
}

.agent-hist__conv-row:hover .agent-hist__conv-actions,
.agent-hist__conv-row:focus-within .agent-hist__conv-actions {
  display: inline-flex;
}

.agent-hist__conv-act {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 24px;
  height: 24px;
  border: none;
  border-radius: 4px;
  background: none;
  color: var(--cf-sub);
  font-size: 13px;
  cursor: pointer;
}

.agent-hist__conv-act:hover {
  background: rgba(0, 73, 176, 0.1);
  color: var(--cf-blue);
}

.agent-hist__conv-act.is-on {
  color: var(--cf-blue);
}

.agent-hist__conv-act.is-danger:hover {
  background: rgba(180, 35, 24, 0.1);
  color: #b42318;
}

.agent-hist__hint {
  padding: 4px 10px;
  color: var(--cf-sub);
  font-size: 13px;
}

.agent-hist__hint--indent {
  padding-left: 12px;
  font-size: 12px;
}

.agent-hist__move-group {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
</style>
