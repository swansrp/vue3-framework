<!--
 * 计划待办清单（旧位薄 re-export，2026-12-02）：组件正源迁至 common/agent 域
 * （InkHub 剥离 agentChat 依赖、组件归一批）。本域 relay 面板（AgentChatPanel）继续走旧名，
 * 新调用方一律 import `@/framework/components/common/agent`（AgentPlanChecklist）。
-->
<script lang="ts">
import AgentPlanChecklist from '../agent/AgentPlanChecklist.vue'
export default AgentPlanChecklist
</script>
