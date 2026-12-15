<template>
  <div class="bidr-agent-workbench">
    <!-- 左历史栏：新对话＋按 agent 过滤的历史问答（list 视图字段） -->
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
          <button
            v-for="item in wb.history"
            :key="item.conversationId"
            type="button"
            class="bidr-agent-workbench__history-item"
            :class="{ 'is-active': item.conversationId === activeConversationId }"
            @click="onOpenConversation(item)"
          >
            <span
              class="bidr-agent-workbench__history-title"
              :title="item.title"
            >{{ item.title }}</span>
          </button>
        </template>
        <div
          v-else
          class="bidr-agent-workbench__history-empty"
        >
          暂无历史问答
        </div>
      </div>
    </aside>

    <!-- 主区：头部（scope chip＋会话态模型选择器＋宿主 #scope 槽）＋地面态/会话态切换 -->
    <div class="bidr-agent-workbench__main">
      <div
        v-if="wb.sessionId || scopeLabel || $slots.scope"
        class="bidr-agent-workbench__head"
      >
        <span
          v-if="scopeLabel"
          class="bidr-agent-workbench__scope-chip"
          :title="scopeLabel"
        >{{ scopeLabel }}</span>
        <span class="bidr-agent-workbench__head-spacer"></span>
        <a-select
          v-if="wb.sessionId && hasModelOptions"
          class="bidr-agent-workbench__model"
          size="small"
          :value="wb.selectedModel"
          :placeholder="wb.effectiveModel || '当前模型'"
          :options="modelSelectOptions"
          @change="onSelectModel"
        />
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
        :tool-labels="toolLabels"
        :initial-instruction="wb.initialInstruction"
        @finished="onPaneFinished"
        @restart="wb.restart"
      />

      <!-- 地面态：输入发起（模型选择器在 Composer bar-left 槽，models 非空才渲染） -->
      <div
        v-else
        class="bidr-agent-workbench__ground"
      >
        <!-- 地面提示槽：宿主可用 #ground-intro="{ fill }" 自定义欢迎内容，
             fill(text) 把文本回填到输入条（示例问题胶囊用）；缺省＝图标＋两行机制提示 -->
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
          show-health
          @send="wb.start"
          @files="wb.addFiles"
          @remove="wb.removeFile"
          @retry="wb.retryFile"
        >
          <template #bar-left>
            <a-select
              v-if="hasModelOptions"
              class="bidr-agent-workbench__model"
              size="small"
              :value="wb.selectedModel"
              :placeholder="wb.effectiveModel || '当前模型'"
              :options="modelSelectOptions"
              @change="onSelectModel"
            />
          </template>
        </Composer>
        <!-- 地面态底部槽：常规问答页把示例问题放在输入卡下方（全宽居中，随宿主样式） -->
        <slot
          name="ground-after"
          :fill="fillGroundInput"
        ></slot>
      </div>
    </div>
  </div>
</template>

<script lang="ts" setup>
/**
 * AgentWorkbench —— 页面级「左历史栏＋单会话工作台」开箱形态（棒4，framework 通用件）
 *
 * 地面态＝Composer 发起（模型选择器在 bar-left 槽）；会话态＝AgentPane 过程工作台。
 * 引擎在本目录 useAgentWorkbench（素材暂存链/发起/历史/在途找回/模型选择全套）。
 * 🔴 纯框架件：零业务常量；能力位驱动显隐；双宿主共享。样式统一在 styles.css（.bidr-agent-workbench 域）。
 */
import { CommentOutlined, RobotOutlined } from '@ant-design/icons-vue'
import { Modal } from 'ant-design-vue'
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
}

const props = withDefaults(defineProps<Props>(), {
  toolLabels: undefined,
  scope: undefined,
  historyPageSize: 50
})

const emit = defineEmits<{
  /** 会话终态上抛（宿主刷新业务数据用） */
  (e: 'finished', kind: 'finish' | 'error' | 'stopped'): void
}>()

const wb = reactive(useAgentWorkbench({
  agentKey: props.agentKey,
  scope: () => ({ label: props.scope?.label, payload: props.scope?.payload }),
  onTerminal: (kind) => emit('finished', kind)
}))

// ==================== 模型选择器（棒3 契约：models 未配不渲染） ====================

const hasModelOptions = computed(() => (wb.modelInfo.models?.length ?? 0) > 0)
const modelSelectOptions = computed(() =>
  (wb.modelInfo.models || []).map(m => ({ label: m, value: m })))

const onSelectModel = (value: any) => {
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
