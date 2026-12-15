<template>
  <div class="bidr-agent-workbench">
    <!-- 主区：头部（scope chip＋宿主 #scope 槽）＋地面态/会话态切换。
         头部只在真有内容时渲染：空行会把会话面板整体顶下一行（2026-12 用户口径「往上提」） -->
    <div class="bidr-agent-workbench__main">
      <div
        v-if="scopeLabel || $slots.scope"
        class="bidr-agent-workbench__head"
      >
        <span
          v-if="scopeLabel"
          class="bidr-agent-workbench__scope-chip"
          :title="scopeLabel"
        >{{ scopeLabel }}</span>
        <span class="bidr-agent-workbench__head-spacer"></span>
        <!-- 宿主自绘选择面板透传缝（本期不用，槽先留） -->
        <slot name="scope"></slot>
      </div>

      <!-- 会话态：单会话工作台（引擎/渲染/控制全在 AgentPane；可续跑） -->
      <AgentPane
        v-if="wb.sessionId"
        class="bidr-agent-workbench__pane"
        variant="workbench"
        :session-id="wb.sessionId"
        :capabilities="wb.capabilities"
        :health="wb.health"
        :model="wb.effectiveModel"
        :model-options="modelNames"
        :tool-labels="toolLabels"
        :initial-instruction="wb.initialInstruction"
        :show-restart="showRestart"
        @finished="onPaneFinished"
        @restart="wb.restart"
        @model-change="onSelectModel"
        @doc-open="onDocOpen"
      />

      <!-- 地面态：输入发起（模型切换入口＝Composer 里的模型名，点文字出候选列表） -->
      <div
        v-else
        class="bidr-agent-workbench__ground"
      >
        <!-- 地面提示槽：宿主可用 #ground-intro="{ fill }" 自定义欢迎内容，fill 回填输入条 -->
        <div class="bidr-agent-workbench__ground-hint">
          <slot
            name="ground-intro"
            :fill="fillGroundInput"
          >
            <RobotOutlined class="bidr-agent-workbench__ground-icon" />
            <p>输入内容发起会话</p>
            <span>可拖入附件补充素材；发起后这里展示执行过程，结束后可继续追问</span>
          </slot>
        </div>
        <Composer
          v-model:text="wb.input"
          class="bidr-agent-workbench__composer"
          :placeholder="composerPlaceholder"
          status=""
          :waiting-question="false"
          :disabled="false"
          :items="wb.files"
          :sending="wb.starting"
          :uploading="wb.processing"
          sendable
          :send-disabled="wb.sendBlocked"
          :capabilities="wb.capabilities"
          :health="wb.health"
          :model="wb.effectiveModel"
          :model-options="modelNames"
          show-health
          @send="wb.start"
          @files="wb.addFiles"
          @remove="wb.removeFile"
          @retry="wb.retryFile"
          @model-change="onSelectModel"
        >
          <template
            v-if="$slots['composer-bar-left']"
            #bar-left
          >
            <slot name="composer-bar-left"></slot>
          </template>
        </Composer>
        <!-- 地面态底部槽：常规问答页把示例问题放在输入卡下方 -->
        <slot
          name="ground-after"
          :fill="fillGroundInput"
        ></slot>
      </div>
    </div>

    <!-- 右历史栏（右上角）：新对话＋历史问答（按 agent 过滤的 list 视图字段） -->
    <aside class="bidr-agent-workbench__side">
      <div class="bidr-agent-workbench__side-head">
        <button
          type="button"
          class="bidr-agent-workbench__side-item"
          @click="onNewConversation"
        >
          <CommentOutlined class="bidr-agent-workbench__side-icon" />
          <span>新对话</span>
        </button>
        <!-- 宿主自定义侧栏菜单行（样式沿用 __side-item；Skills·插件等业务入口） -->
        <slot name="side-menu"></slot>
      </div>
      <div class="bidr-agent-workbench__history-head">
        最近
      </div>
      <div class="bidr-agent-workbench__history">
        <div
          v-if="wb.historyLoading"
          class="bidr-agent-workbench__history-tip"
        >
          加载中…
        </div>
        <template v-else-if="wb.history.length > 0">
          <div
            v-for="item in wb.history"
            :key="item.conversationId"
            class="bidr-agent-workbench__history-row"
          >
            <button
              type="button"
              class="bidr-agent-workbench__history-item"
              :class="{ 'is-active': item.conversationId === activeConversationId }"
              @click="onOpenConversation(item)"
            >
              <span
                class="bidr-agent-workbench__history-title"
                :title="item.title"
              >{{ item.title }}</span>
              <span class="bidr-agent-workbench__history-meta">
                <span>{{ formatHistoryTime(item.updateTime) }}</span>
                <span v-if="item.messageCount != null">{{ item.messageCount }} 条</span>
              </span>
            </button>
            <!-- 删除单条历史：悬停/触屏常显；独立按钮（不能嵌在条目 button 里） -->
            <button
              type="button"
              class="bidr-agent-workbench__history-del"
              title="删除这条历史"
              @click.stop="onDeleteConversation(item)"
            >
              <DeleteOutlined />
            </button>
          </div>
        </template>
        <div
          v-else
          class="bidr-agent-workbench__history-empty"
        >
          暂无历史问答
        </div>
      </div>
    </aside>
  </div>
</template>

<script lang="ts" setup>
/**
 * AgentWorkbench —— 页面级「单会话工作台＋右历史栏」开箱形态（棒4，framework 通用件）
 *
 * 地面态＝Composer 发起（模型选择器在 bar-left 槽）；会话态＝AgentPane 过程工作台。
 * 引擎在本目录 useAgentWorkbench（素材暂存链/发起/历史/在途找回/模型选择全套）。
 * 🔴 纯框架件：零业务常量；能力位驱动显隐；双宿主共享。样式统一在 styles.css（.bidr-agent-workbench 域）。
 */
import { CommentOutlined, DeleteOutlined, RobotOutlined } from '@ant-design/icons-vue'
import { message, Modal } from 'ant-design-vue'
import dayjs from 'dayjs'
import { computed, onMounted, onUnmounted, reactive, ref, watch } from 'vue'

import AgentPane from './AgentPane.vue'
import Composer from './composer/Composer.vue'
import { useAgentWorkbench } from './useAgentWorkbench'

interface Props {
  /** agent 注册键（必传）：能力位/发起/历史过滤全按它走 */
  agentKey: string
  /** 业务工具人话名注入（透传 AgentPane → 事件流工具卡） */
  toolLabels?: Record<string, string>
  /** 作用域：label＝头部 chip；payload＝随发起 payload 透传 agent（每帧读现态，发起时定格） */
  scope?: { label?: string; payload?: Record<string, any> }
  /** 历史列表条数（缺省 50，新→旧） */
  historyPageSize?: number
  /** 地面态输入框占位（缺省走 Composer 自带文案；宿主可换成业务口吻） */
  composerPlaceholder?: string
  /** 终态是否显示「重新发起」（缺省 true；工作台形态下与「新对话」重复，宿主可按业务关掉） */
  showRestart?: boolean
}

const props = withDefaults(defineProps<Props>(), {
  toolLabels: undefined,
  scope: undefined,
  historyPageSize: 50,
  showRestart: true
})

const emit = defineEmits<{
  /** 会话发起成功（sessionId 就位；宿主刷新历史列表用） */
  (e: 'started'): void
  /** 会话终态上抛（宿主刷新业务数据用） */
  (e: 'finished', kind: 'finish' | 'error' | 'stopped'): void
  /** 正文出处链接被点（#doc-<id>）：原样上抛（含链接文字 locator），预览面与定位由宿主实现 */
  (e: 'docOpen', docId: string, locator?: string): void
}>()

const wb = reactive(useAgentWorkbench({
  agentKey: props.agentKey,
  scope: () => ({ label: props.scope?.label, payload: props.scope?.payload }),
  onTerminal: (kind) => emit('finished', kind)
}))

watch(() => wb.sessionId, (id, old) => {
  if (id && !old) emit('started')
})

// ==================== 模型切换（入口＝Composer 里的模型名，点文字出候选列表） ====================

/** 可切换候选模型：转发引擎（./useAgentModel 单源）；空＝模型名只作展示小字，不可点 */
const modelNames = computed<string[]>(() => wb.modelNames)

const onSelectModel = (value: string) => {
  void wb.selectModel(String(value ?? ''))
}

// ==================== 历史栏 ====================

/** 左栏当前高亮的历史条目（打开会话时点亮；新对话清除） */
const activeConversationId = ref<string | null>(null)

const onOpenConversation = (item: { conversationId: string }) => {
  activeConversationId.value = item.conversationId
  void wb.openConversation(item.conversationId)
}

const onNewConversation = () => {
  activeConversationId.value = null
  wb.resetPanel()
}

/** 出处链接点击转发：把「文档 id + 链接文字（可带“引号定位”）」一并交给宿主预览面 */
const onDocOpen = (docId: string, locator?: string) => {
  emit('docOpen', docId, locator)
}

/** 删除单条历史：确认后调后端（仅本人），打开中的那条一并回地面态 */
const onDeleteConversation = (item: { conversationId: string; title: string }) => {
  Modal.confirm({
    title: '删除历史问答',
    content: `「${item.title}」删除后不可恢复，是否继续？`,
    okText: '删除',
    okType: 'danger',
    cancelText: '取消',
    onOk: async () => {
      try {
        await wb.removeConversation(item.conversationId)
        if (activeConversationId.value === item.conversationId) {
          activeConversationId.value = null
          wb.resetPanel()
        }
        message.success('已删除')
      } catch (e: any) {
        message.error(e?.message || '删除失败，请稍后重试')
      }
    }
  })
}

/** updateTime 毫秒时间戳 → 短格式；字符串（后端已格式化）原样展示 */
const formatHistoryTime = (t?: number | string | null) => {
  if (t == null || t === '') return ''
  if (typeof t === 'number') return dayjs(t).format('MM-DD HH:mm')
  return String(t)

/** 宿主侧桥（2026-12-14 追加，纯加法）：外层左菜单接管历史列表与「新对话」时用；
 *  不提供任何内部状态写口，只暴露动作与只读列表。 */
defineExpose({
  newConversation: onNewConversation,
  openConversation: (item: { conversationId: string }) => onOpenConversation(item),
  history: () => wb.history,
  historyLoading: () => wb.historyLoading
})

/** 地面提示槽回填：示例问题点选即写入输入条（不自动发送，用户可改） */
const fillGroundInput = (text: string) => {
  wb.input = String(text ?? '')
}
}

// ==================== 作用域变更缝 ====================

/** scope chip 文案（空＝不渲染 chip） */
const scopeLabel = computed(() => (props.scope?.label || '').trim())

/** scope 深比较键（label＋payload JSON）：变化才触发，宿主重渲染同值对象不误报 */
const scopeKey = computed(() => JSON.stringify([props.scope?.label ?? null, props.scope?.payload ?? null]))

watch(scopeKey, () => {
  // 无会话：静默（下次发起自然带新作用域）；有会话：确认后新开（发起时定格，旧会话不受影响）
  if (!wb.sessionId) return
  Modal.confirm({
    title: '作用域已变化',
    content: '当前会话的作用域在发起时定格；新开一个对话？',
    okText: '新开对话',
    cancelText: '继续当前会话',
    onOk: () => {
      activeConversationId.value = null
      wb.resetPanel()
    }
  })
})

// ==================== 会话态事件转接 ====================

const onPaneFinished = (kind: 'finish' | 'error' | 'stopped') => {
  wb.onFinished(kind)
  emit('finished', kind)
}

// ==================== 装配与清理 ====================

onMounted(() => {
  void wb.loadCapabilities()
  void wb.loadModelInfo()
  void wb.loadHistory(props.historyPageSize)
  void wb.restoreActive()
})

onUnmounted(() => {
  wb.dispose()
})
</script>
