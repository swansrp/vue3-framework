<template>
  <div class="body">
    <content-layout
      :width="width"
      class="dark-content-layout"
    >
      <template #side>
        <div class="desc-wrapper">
          <!-- sidePlain: 插槽内容自带 a-descriptions(如 FilterItems 组件)，不再外包 -->
          <slot
            v-if="sidePlain"
            name="side"
          ></slot>
          <a-descriptions
            v-else
            :column="1"
            class="scrollable-descriptions"
            layout="vertical"
          >
            <slot name="side"></slot>
          </a-descriptions>
        </div>
      </template>
      <template #content>
        <div class="dark-dialog">
          <div class="title">
            {{ props.title || router.currentRoute.value.meta.title }}
            <!-- 运行态 → 配置页快捷入口(小齿轮; 无配置页菜单权限时不渲染) -->
            <span
              v-if="jumpPortalName"
              class="title-admin-jump"
            >
              <portal-admin-jump
                theme="dark"
                :portal-name="jumpPortalName"
                :table-code="jumpTableCode"
              />
            </span>
          </div>
          <div class="dialog-info">
            <!-- table 插槽: 外部自定义表格区(如多 Tab 页面), 未传时按 tableMode 走默认渲染 -->
            <slot
              v-if="slots.table"
              name="table"
            ></slot>
            <portal
              v-else-if="tableMode === 'portal'"
              v-bind="$attrs"
              :action-width="0"
              :advance="advance"
              :advance-condition="advanceCondition"
              :base-domain="baseDomain"
              :computed-columns="computedColumns"
              :current-page="currentPage"
              :data="data"
              :default-sort-column="defaultSortColumn"
              :download-file-name="getDownloadFileName"
              :height-bias="heightBias"
              :page-size="50"
              :select-column-condition="selectColumnCondition"
              :show-loading="showLoading"
              :table-id="tableId"
              hide-admin-jump
              hide-refresh
              hide-row-selection
              read-only
              multi-header
              @config-loaded="(...args) => emit('config-loaded', ...args)"
            >
              <!-- 转发所有具名插槽(table 插槽是本组件的扩展点, 不属于 portal) -->
              <template
                v-for="(slotFn, name) in portalPassSlots"
                :key="name"
                #[name]="slotProps"
              >
                <component
                  :is="slotFn"
                  v-bind="slotProps"
                />
              </template>
            </portal>
            <!-- 透视报表模式: 表格主体为纯表格组件 pivot, 外壳(背景/标题/侧栏)仍由本组件提供 -->
            <pivot-table
              v-else-if="portalTableConfig"
              :portal-table-config="portalTableConfig"
              :condition="condition"
            />
          </div>
        </div>
      </template>
    </content-layout>
  </div>
</template>

<script lang="ts" setup>
import { Ref } from 'vue'


import { PortalTableVO } from '@/framework/apis/portal/table'
import { ConditionListType } from '@/framework/components/common/AdvancedSearch/ConditionList/type'
import PortalAdminJump from '@/framework/components/common/PortalAdminJump/index.vue'
import { QuerySortType } from '@/framework/components/common/Portal/type'
import PivotTable from '@/framework/views/MainContent/Portal/pivot.vue'

/**
 * 左侧筛选栏只需要写 a-descriptions-item
 * tableMode 决定表格主体: portal=普通 Portal 表格, pivot=透视报表(pivot 纯表格组件)
 */
defineOptions({ inheritAttrs: false })
const router = useRouter()
const slots = useSlots()
/** 转发给内部 portal 的插槽(排除本组件扩展点 table) */
const portalPassSlots = computed(() => {
  const passed: Record<string, any> = {}
  Object.entries(slots).forEach(([name, fn]) => {
    if (name !== 'table') {
      passed[name] = fn
    }
  })
  return passed
})
const getDownloadFileName = (): string => {
  return props.downloadFileName ? props.downloadFileName : router.currentRoute.value.meta.title as string
}
const props = withDefaults(
  defineProps<{
    tableId: string
    width?: number | string
    baseDomain?: string
    title?: string
    downloadFileName?: string
    defaultSortColumn?: Array<QuerySortType>
    condition?: Array<ConditionListType>
    advance?: boolean
    selectColumnCondition?: Map<string, any>
    showLoading?: boolean
    data?: Array<any>
    computedColumns?: Record<string, (row: any) => any>
    /** 侧栏插槽自带 a-descriptions 时置 true(组件 vnode 不能被 descriptions 展开) */
    sidePlain?: boolean
    /** 表格主体模式: portal=普通 Portal 表格, pivot=透视报表 */
    tableMode?: 'portal' | 'pivot'
    /** 透视报表配置(tableMode=pivot 时必传) */
    portalTableConfig?: PortalTableVO
    /** 传给 Portal 的高度扣减基准；传值即启用 Portal 的几何实测表高(外壳已是容器实高，不会自反馈) */
    heightBias?: number
    /** 多页签场景当前激活页签的 portalName(缺省按 tableMode 取 pivot 表格配置/tableId) */
    adminPortalName?: string
    /** 多页签场景当前激活页签的 tableCode(透视页直达「报表配置」用) */
    adminTableCode?: string
  }>(),
  {
    width: 260,
    baseDomain: undefined,
    title: '',
    downloadFileName: undefined,
    condition: [] as any,
    defaultSortColumn: undefined,
    advance: false,
    selectColumnCondition: undefined,
    showLoading: false,
    data: undefined,
    computedColumns: undefined,
    sidePlain: false,
    tableMode: 'portal',
    portalTableConfig: undefined,
    heightBias: 225,
    adminPortalName: undefined,
    adminTableCode: undefined
  }
)
/** 配置入口跟随的 portalName: 多页签激活项 > tableId > 透视表格配置 */
const jumpPortalName = computed(() =>
  props.adminPortalName
  || props.tableId
  || props.portalTableConfig?.portalName
  || ''
)
/** 透视页带 tableCode 入口直达「报表配置」; 普通 portal 表不带(多页签由外部显式传空串抑制回落) */
const jumpTableCode = computed(() => {
  if (props.adminTableCode !== undefined) {
    return props.adminTableCode
  }
  return props.tableMode === 'pivot' ? props.portalTableConfig?.tableCode || '' : ''
})
const { tableId, width, baseDomain, condition, advance, selectColumnCondition, showLoading, data, computedColumns, heightBias } = toRefs(props)
const currentPage: Ref<number> = ref(1)
const emit = defineEmits(['config-loaded'])
const advanceCondition = computed(() => {
  currentPage.value = 1
  return { conditionList: condition.value } as ConditionListType
})

onMounted(() => {
})
</script>

<style lang="less" scoped src="@/framework/components/common/Portal/css/dark.css"></style>
<style lang="less" scoped>
/* DarkTable 组件封装样式 */
.desc-wrapper {
  height: 100%;
  display: flex;
  flex-direction: column;
  box-sizing: border-box;
  background: transparent;
  color: white;
}

.scrollable-descriptions {
  flex: 1;
  overflow-y: auto;
  background: transparent;
}

.scrollable-descriptions :deep(.ant-descriptions-row) {
  display: flex;
  flex: 1;
}

.scrollable-descriptions :deep(.ant-descriptions-item) {
  flex: 1;
  display: flex;
  align-items: center;
  box-sizing: border-box;
}

// item 为 flex 后, 内部容器默认收缩为内容宽( select 会塌缩), 补宽度链让控件的 95% 生效
.scrollable-descriptions :deep(.ant-descriptions-item-container) {
  flex: 1;
  width: 100%;
}

.scrollable-descriptions :deep(.ant-descriptions-item-content) {
  display: block;
  width: 100%;
}

/* 整页壳高度链：外壳只做「按容器实高分配」，滚动语义只留给左侧筛选区与表格自身。
   旧链是 100vh/850px 硬编码（dark.css 把 .ant-layout 钉 100vh、.dialog-info 写死 850px），
   在嵌入态/带顶栏态都会溢出，逐层冒出多条竖滚动条；这里统一改成百分比 + flex 链。
   前缀 .body 提一级特异性，压过 dark.css 的 :deep(.ant-layout) 与 ContentLayout 的同名规则。 */
.body :deep(.dark-content-layout) {
  height: 100% !important;
  overflow: hidden !important;
}

/* 确保侧边栏显示；高度扣掉 dark.css 的上下 5px 外边距，否则侧栏比容器高 10px 又冒一条 */
.body :deep(.side-wrapper) {
  height: calc(100% - 10px);
  visibility: visible !important;
  display: block !important;
}

.body :deep(.content-panel) {
  overflow: hidden !important;
}

/* dark.css 给 .portal-table-space 加了 margin:8px，撞上 Portal 的 width:100% → 右侧溢出 8px 出横向条 */
.body :deep(.portal-table-space) {
  margin: 0 !important;
}

.outer-wrap {
  height: 100%;
  width: 100%;
  background-size: cover;
  background-color: #143662;
  background-image: url("imgs/dashboard-bg.svg");
  background-repeat: no-repeat;
}

.background-img {
  height: 100%;
  width: 100%;
  background-size: cover;
  background-image: url("imgs/bg-shadow.svg");
  background-repeat: no-repeat;
}

.body {
  height: 100%;
  width: 100%;
  background-size: cover;
  background-color: #143662;
  background-image: url("imgs/dashboard-bg.svg");
  background-repeat: no-repeat;
}

.dark-dialog {
  background: url("imgs/dialog-bg.png") no-repeat center center;
  width: 100%;
  height: 100%;
  background-size: 100% 100%;
  margin-left: -3px;
  display: flex;
  flex-direction: column;
  overflow: hidden;

  .title {
    position: relative;
    line-height: 35px;
    color: #fff;
    font-size: 35px;
    font-weight: 700;
    width: 100%;
    height: 60px;
    flex: none;
    box-sizing: border-box;
    display: flex;
    justify-content: center;
    font-family: 'Noto Sans SC', serif;
  }

  .title-admin-jump {
    position: absolute;
    top: 50%;
    right: 12px;
    transform: translateY(-50%);
    display: inline-flex;
  }

  .dialog-info {
    position: relative;
    width: 98%;
    flex: 1 1 auto;
    min-height: 0;
    height: auto;
    margin: 5px auto;
    transform: translateY(-20px);
    // 链上高度已按容器实高取齐，表格由 Portal 几何实测收敛，正常不出现滚动条；
    // 仍留 auto 兜底：万一内容超出（如 Portal 配置预览把滚动交给本层），宁滚不裁
    overflow: auto;
    
    // 强制覆盖表格行背景颜色
    :deep(.portal-table),
    :deep(.surely-table) {
      background-color: rgb(2, 57, 85) !important;
      
      tr:nth-child(even),
      .surely-table-row:nth-child(even) {
        background-color: #1B475D !important;
        background: #1B475D !important;
        color: #ffffff !important;
        border-bottom: 1px solid rgba(255, 255, 255, 0.1) !important;
      }
      
      tr:nth-child(odd),
      .surely-table-row:nth-child(odd) {
        background-color: #0E3D55 !important;
        background: #0E3D55 !important;
        color: #ffffff !important;
        border-bottom: 1px solid rgba(255, 255, 255, 0.1) !important;
      }
      
      tr:nth-child(even):hover,
      .surely-table-row:nth-child(even):hover {
        background-color: #1F5570 !important;
        background: #1F5570 !important;
      }
      
      tr:nth-child(odd):hover,
      .surely-table-row:nth-child(odd):hover {
        background-color: #154A66 !important;
        background: #154A66 !important;
      }
      
      // 单元格边框修复
      td,
      .surely-table-cell {
        border-right: none !important;
        border-bottom: 1px solid rgba(255, 255, 255, 0.2) !important;
        border-top: none !important;
        border-left: 1px solid rgba(255, 255, 255, 0.3) !important;
      }
      
      // 最后一行和最后一列不显示边框
      tr:last-child td,
      tr:last-child .surely-table-cell {
        border-bottom: none !important;
      }
      
      td:last-child,
      .surely-table-cell:last-child {
        border-right: none !important;
      }
    }
    
    :deep(.surely-table-body) {
      background-color: rgb(2, 57, 85) !important;
      
      .surely-table-row:nth-child(even) {
        background-color: #1B475D !important;
        background: #1B475D !important;
        color: #ffffff !important;
      }
      
      .surely-table-row:nth-child(odd) {
        background-color: #0E3D55 !important;
        background: #0E3D55 !important;
        color: #ffffff !important;
      }
    }
  }
}
</style>