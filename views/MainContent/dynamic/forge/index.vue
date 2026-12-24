<template>
  <div
    class="forge-container"
    :class="{ 'has-history-tab': hasHistoryTab }"
  >
    <a-tabs
      v-model:active-key="activeTab"
      type="card"
    >
      <a-tab-pane
        key="matrix"
        tab="矩阵管理"
      >
        <MatrixManage
          ref="matrixManageRef"
          @select="handleSelectMatrix"
        />
      </a-tab-pane>
      <a-tab-pane
        key="portal"
        tab="Portal配置"
        :disabled="!currentMatrix || currentMatrix.status === '0'"
      >
        <PortalConfig
          v-if="currentMatrix && currentMatrix.id"
          data-mode="MATRIX"
          :reference-id="Number(currentMatrix.id)"
          :custom-refresh-fn="handleRefreshPortal"
          :generate-portal-fn="handleGeneratePortal"
        />
      </a-tab-pane>
    </a-tabs>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute } from 'vue-router'

import MatrixManage from './components/MatrixManage.vue'
import type { MatrixInfo } from './types'
import { refreshPortalForMatrix, generatePortalForMatrix } from '../apis/portalGenerateController'
import { sysMatrixQueryById } from '../apis/sysMatrixPortalController'

import { getUrlParam } from '@/framework/network/utils'
import { useTabStore } from '@/framework/store/nav'
import { isEmbeddedChrome } from '@/framework/utils/embed'
import PortalConfig from '@/framework/views/MainContent/PortalConfig/index.vue'

const route = useRoute()
const activeTab = ref('matrix')
const currentMatrix = ref<MatrixInfo | null>(null)
const matrixManageRef = ref()

// 路由历史页签条（HistoryTab，固定34px）与页面同处 .content-body，页面按100%取高会把它
// 算漏——多出的34px变成整页右侧滚动条。完整壳下有页签时扣掉；嵌入壳（无页签）不扣。
const tabStore = useTabStore()
const hasHistoryTab = computed(() => tabStore.isNeedNav && !isEmbeddedChrome())

// URL 预选: ?matrix=<matrixId>，供运行态报表页「矩阵配置」跳转
const applyUrlMatrix = async () => {
  const raw = getUrlParam<string>('matrix')
  if (!raw) {
    return
  }
  if (currentMatrix.value && String(currentMatrix.value.id) === String(raw)) {
    return
  }
  try {
    const res = await sysMatrixQueryById({ id: String(raw) }, false, false, false)
    const record = res?.payload
    if (!record?.id) {
      return
    }
    currentMatrix.value = record
    matrixManageRef.value?.applyPreselect?.(record)
  } catch (e) {
    console.error('定位矩阵失败:', e)
  }
}

const handleSelectMatrix = (matrix: MatrixInfo | null) => {
  currentMatrix.value = matrix
  // 如果取消选择，切回矩阵管理tab
  if (!matrix) {
    activeTab.value = 'matrix'
  }
}

// Matrix专用刷新函数
const handleRefreshPortal = (portalName: string, matrixId: number) => {
  return refreshPortalForMatrix({
    name: portalName,
    referenceId: matrixId,
    dataMode: 'MATRIX'
  })
}

// Matrix专用生成Portal函数
const handleGeneratePortal = (params: { portalName: string, displayName: string, referenceId: number, dataMode: string }) => {
  // 自动添加Matrix后缀
  let finalPortalName = params.portalName
  if (!finalPortalName.endsWith('Matrix')) {
    finalPortalName = finalPortalName + 'Matrix'
  }
  
  return generatePortalForMatrix({
    dataMode: params.dataMode,
    portalName: finalPortalName,
    displayName: params.displayName,
    matrixId: params.referenceId
  })
}

onMounted(applyUrlMatrix)

// keep-alive 下二次跳转不会重跑 onMounted: 参数变化时再定位一次
watch(
  () => route.query.matrix,
  () => {
    applyUrlMatrix()
  }
)
</script>

<style scoped lang="less">
.forge-container {
  padding: 16px;
  height: 100%;
  background: var(--bg-base);

  // 路由页签条与页面是 .content-body 下的兄弟节点，100%会把34px页签条一起算进来
  &.has-history-tab {
    height: calc(100% - 34px);
  }

  :deep(.ant-tabs) {
    height: 100%;
    background: var(--bg-elevated);
    padding: 0;
    border-radius: 4px;
  }

  :deep(.ant-tabs-content) {
    height: 100%;
    padding: 0;
  }

  :deep(.ant-tabs-tabpane) {
    height: 100%;
    padding: 0;
  }

  // PortalConfig组件样式覆盖 - 移除左侧间距让组件紧贴左侧
  :deep(.root) {
    height: 100%;
  }

  :deep(.table-list) {
    margin-left: 0;
  }
}
</style>
