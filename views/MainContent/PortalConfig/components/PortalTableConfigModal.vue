<template>
  <a-modal
    v-model:open="visible"
    :title="
      '表格配置' +
        (portalConfig?.displayName ? ' - ' + portalConfig.displayName : '')
    "
    width="100%"
    wrap-class-name="portal-table-config-full"
    :footer="null"
    @cancel="handleCancel"
  >
    <div class="table-config-container">
      <!-- 左侧：Table 配置列表 -->
      <div class="table-list-panel">
        <div class="panel-header panel-header-col">
          <div class="panel-header-row">
            <span>表格配置列表</span>
            <a-button
              type="primary"
              size="small"
              @click="handleAddTable"
            >
              <template #icon>
                <PlusOutlined />
              </template>
              新增
            </a-button>
          </div>
          <div class="panel-header-row">
            <a-button
              size="small"
              :loading="reportExporting"
              @click="handleExportReportConfig"
            >
              <template #icon>
                <DownloadOutlined />
              </template>
              导出全部
            </a-button>
            <a-button
              size="small"
              :loading="reportImporting"
              @click="allFileInputRef?.click()"
            >
              <template #icon>
                <UploadOutlined />
              </template>
              导入全部
            </a-button>
          </div>
        </div>
        <input
          ref="allFileInputRef"
          type="file"
          accept=".json"
          style="display: none"
          @change="handleAllFileChange"
        />
        <div class="table-search-row">
          <a-input
            v-model:value="tableSearch"
            placeholder="搜索标题/编码/备注"
            size="small"
            allow-clear
          >
            <template #prefix>
              <SearchOutlined />
            </template>
          </a-input>
        </div>
        <div class="panel-content">
          <div
            v-for="table in filteredTableList"
            :key="table.id"
            :class="['table-item', { active: selectedTable?.id === table.id }]"
            @click="handleSelectTable(table)"
          >
            <div class="table-item-content">
              <div
                class="table-name"
                :title="table.title || table.tableCode"
              >
                {{ table.title || table.tableCode || "未命名" }}
              </div>
              <div class="table-info">
                {{ table.title && table.tableCode ? table.tableCode + " | " : "" }}ID: {{ table.id }}
              </div>
              <div
                v-if="table.remark"
                class="table-remark"
                :title="table.remark"
              >
                {{ table.remark }}
              </div>
            </div>
            <div class="table-item-actions">
              <a-button
                type="link"
                size="small"
                danger
                @click.stop="handleDeleteTable(table)"
              >
                <DeleteOutlined />
              </a-button>
            </div>
          </div>
          <a-empty
            v-if="tableList.length === 0"
            description="暂无配置"
          />
          <a-empty
            v-else-if="filteredTableList.length === 0"
            description="无匹配配置"
          />
        </div>
      </div>

      <!-- 右侧：配置详情 -->
      <div class="config-detail-panel">
        <template v-if="selectedTable">
          <!-- 三个配置域并排 tab，避免纵向滚动 -->
          <a-tabs
            v-model:active-key="configActiveTab"
            class="config-tabs"
          >
            <a-tab-pane
              key="basic"
              tab="基础配置"
            >
              <portal-table-basic-pane
                :table="selectedTable"
                :table-list="tableList"
                :portal-config="portalConfig"
                :available-fields="availableFields"
                :exporting="reportExporting"
                :importing="reportImporting"
                @saved="loadTableList"
                @export="handleExportSingleReportConfig"
                @import="handleImportSingleReportConfig"
              />
            </a-tab-pane>

            <a-tab-pane
              key="filter"
              tab="筛选项配置"
            >
              <portal-table-filter-pane
                :table-id="selectedTable.id"
                :columns="columns"
                :portal-config="portalConfig"
                :available-fields="availableFields"
              />
            </a-tab-pane>

            <a-tab-pane
              key="pivot"
              tab="透视列配置"
              :disabled="selectedTable.pivotMode !== '1'"
            >
              <portal-table-pivot-column-pane
                :table-id="selectedTable.id"
                :table-code="selectedTable.tableCode"
                :pivot-mode="selectedTable.pivotMode"
                :columns="columns"
                :available-fields="availableFields"
                :portal-name="portalName"
                :table-list="tableList"
              />
            </a-tab-pane>

            <a-tab-pane
              key="pivotPerm"
              tab="透视列权限"
              :disabled="selectedTable.pivotMode !== '1'"
            >
              <ResourcePermPanel
                v-if="portalName"
                :key="'pivot-perm-' + selectedTable.id"
                resource-type="sys_portal_pivot"
                :resource-id="portalName"
                :resource-name="portalConfig?.displayName || portalName"
                :extra-data-editor="PortalColumnPermEditor"
                :extra-data-editor-props="{ columnOptions: pivotPermOptions, title: '设置隐藏透视列', tip: '透视父列/度量默认全部显示（√）；点一下把某列切成不显示（×）即对该主体隐藏（度量在 row 布局下按行隐藏）。' }"
                extra-data-label="隐藏列"
              />
            </a-tab-pane>
            <template #rightExtra>
              <a-button
                size="small"
                @click="handlePreviewConfig"
              >
                <template #icon>
                  <EyeOutlined />
                </template>
                预览配置
              </a-button>
            </template>
          </a-tabs>
        </template>
        <a-empty
          v-else
          description="请选择或新增一个表格配置"
        />
      </div>
    </div>

    <!-- 配置预览弹窗：直接挂运行态表格组件，按当前配置的 tableCode 渲染真实数据 -->
    <a-modal
      v-model:open="previewVisible"
      :title="'配置预览' + (previewTableCode ? ' - ' + previewTableCode : '')"
      width="90%"
      :style="{ top: '24px' }"
      :body-style="{ height: '78vh', overflow: 'hidden', padding: '0' }"
      :footer="null"
    >
      <div
        v-if="previewVisible && previewTableCode"
        class="preview-host"
      >
        <portal-table-view
          :key="'preview-' + previewTableCode + '-' + previewSeq"
          :table-id="previewTableCode"
        />
      </div>
    </a-modal>
  </a-modal>
</template>

<script setup lang="ts">
import { DeleteOutlined, DownloadOutlined, EyeOutlined, PlusOutlined, SearchOutlined, UploadOutlined } from '@ant-design/icons-vue'
import { message, Modal } from 'ant-design-vue'
import { computed, ref, watch } from 'vue'


import PortalTableBasicPane from './tableConfig/PortalTableBasicPane.vue'
import PortalTableFilterPane from './tableConfig/PortalTableFilterPane.vue'
import PortalTablePivotColumnPane from './tableConfig/PortalTablePivotColumnPane.vue'

import {
  addPortalTable,
  addPortalTableFilter,
  addPortalPivotColumn,
  deletePortalTable,
  deletePortalTableFilterList,
  deletePortalPivotColumn,
  getPortalTableFilterList,
  getPortalTableList,
  getPortalPivotColumnList,
  PortalPivotColumnVO,
  PortalTableFilterVO,
  PortalTableVO,
  REPORT_TABLE_SYNC_FIELDS,
  updatePortalTable,
  updatePortalTableFilter,
  updatePortalPivotColumn,
} from '@/framework/apis/portal/table'
import ResourcePermPanel from '@/framework/components/common/ResourcePerm/ResourcePermPanel.vue'
import { strRemoveLF } from '@/framework/utils/common'
import { downloadJsonConfig, readJsonFile } from '@/framework/utils/configTransfer'
import PortalTableView from '@/framework/views/MainContent/Portal/table.vue'
import PortalColumnPermEditor from '@/framework/views/MainContent/PortalConfig/PortalColumnPermEditor.vue'

const props = defineProps<{
  modelValue: boolean;
  portalName?: string;
  portalConfig?: any;
  columns?: any[];
  /** 打开时默认选中的报表编码(运行态透视页「报表配置」直达用) */
  initialTableCode?: string;
}>()

const emit = defineEmits<{
  'update:modelValue': [value: boolean];
}>()

const visible = ref(false)
const saving = ref(false)
const tableList = ref<PortalTableVO[]>([])
const selectedTable = ref<PortalTableVO | null>(null)
// 列表本地搜索: 标题/编码/备注任一命中即显示(报表多了以后靠它定位)
const tableSearch = ref('')
const filteredTableList = computed(() => {
  const kw = tableSearch.value.trim().toLowerCase()
  if (!kw) return tableList.value
  return tableList.value.filter((t) =>
    [t.title, t.tableCode, t.remark].some((v) => (v || '').toLowerCase().includes(kw)))
})
// 导出/导入状态
const reportExporting = ref(false)
const reportImporting = ref(false)

// 配置域 tab 当前页(基础配置/筛选项配置/透视列配置)
const configActiveTab = ref('basic')
// 关闭透视模式时若停留在透视相关 tab，自动回基础配置
watch(
  () => selectedTable.value?.pivotMode,
  (mode) => {
    if (mode !== '1' && (configActiveTab.value === 'pivot' || configActiveTab.value === 'pivotPerm')) {
      configActiveTab.value = 'basic'
    }
  }
)

// 可选字段列表（由 props.columns 推导，一次计算分发给各面板）
// displayName 保留原样(筛选配置按它精确匹配落库数据), 仅展示标签(title)拆掉换行符
const availableFields = computed(
  () =>
    (props.columns || []).map((col: any) => ({
      key: col.property,
      title: `${strRemoveLF(col.displayName)} (${col.property})`,
      property: col.property,
      displayName: col.displayName,
      reference: col.reference,
    }))
)

// ===== 透视列权限（sys_portal_pivot）候选：透视父列(p:itemValue) + 度量(m:field) =====
// 候选均为配置正源（与运行态共用），不经任何隐藏过滤，管理员可自由勾选/取消
const pivotColumnItems = ref<Array<{ itemValue: string; itemName: string }>>([])
const loadPivotPermColumns = async (tableId: number | undefined) => {
  if (!tableId) { pivotColumnItems.value = []; return }
  try {
    const res = await getPortalPivotColumnList(tableId, false, false, false)
    pivotColumnItems.value = (res?.payload?.records || []).map((c: any) => ({ itemValue: c.itemValue, itemName: c.itemName }))
  } catch (error) {
    console.error('加载透视列权限候选失败:', error)
    pivotColumnItems.value = []
  }
}
// property -> displayName，用于度量缺省名回退
const columnLabelMap = computed(() => {
  const map: Record<string, string> = {}
  ;(props.columns || []).forEach((col: any) => { map[col.property] = col.displayName })
  return map
})
// 当前选中表格的度量配置（pivotMeasures JSON）
const measureRows = computed<any[]>(() => {
  const raw = selectedTable.value?.pivotMeasures
  if (!raw) { return [] }
  try {
    const parsed = JSON.parse(raw)
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
})
const pivotPermOptions = computed(() => {
  const opts: Array<{ label: string; token: string; group: string }> = []
  // 权限 token 按字段维度: 同字段多条件各出一列时仍是同一个 m: 勾选项, 不重复列出
  const measureTokens = new Set<string>()
  pivotColumnItems.value.forEach((c) => {
    if (c.itemValue) { opts.push({ label: c.itemName || c.itemValue, token: `p:${c.itemValue}`, group: '透视父列' }) }
  })
  measureRows.value.forEach((m: any) => {
    if (m?.field && !measureTokens.has(m.field)) {
      measureTokens.add(m.field)
      opts.push({ label: m.label || columnLabelMap.value[m.field] || m.field, token: `m:${m.field}`, group: '度量' })
    }
  })
  return opts
})
// 选中表格/透视模式变化时，补载透视父列候选
watch(
  () => [selectedTable.value?.id, selectedTable.value?.pivotMode] as const,
  ([id, mode]) => {
    if (mode === '1') { loadPivotPermColumns(id) } else { pivotColumnItems.value = [] }
  },
  { immediate: true }
)

// 打开瞬间捕获一次初始报表编码(父级随后会清空该 prop, 避免后续手动打开弹窗被粘住)
const pendingTableCode = ref('')
watch(
  () => props.modelValue,
  (newVal) => {
    visible.value = newVal
    if (newVal) {
      pendingTableCode.value = props.initialTableCode || ''
      loadTableList()
    }
  }
)

watch(visible, (newVal) => {
  emit('update:modelValue', newVal)
})

// 加载表格配置列表
const loadTableList = async () => {
  if (!props.portalName) {
    tableList.value = []
    return
  }
  try {
    const res = await getPortalTableList(props.portalName)
    if (res.payload?.records) {
      tableList.value = res.payload.records
      // URL 直达: 默认选中指定报表
      if (pendingTableCode.value) {
        const hit = tableList.value.find(t => t.tableCode === pendingTableCode.value)
        if (hit) {
          selectedTable.value = hit
        }
      }
    }
  } catch (error) {
    console.error('加载表格配置失败:', error)
  }
}

// 选择表格配置(各面板通过 table/tableId prop 变化自行初始化)
const handleSelectTable = (table: PortalTableVO) => {
  selectedTable.value = table
}

// 新增时的占位编码: table_code 是全局唯一键, 空串也只能存在一条,
// 若以空编码落库, 第二条未命名配置就会唯一键冲突, 堵死后续所有人的新增;
// 先给唯一占位值, 用户在「基础配置」里改成正式编码
const buildDraftTableCode = () => {
  const existing = new Set(tableList.value.map((t) => t.tableCode))
  let code = ''
  do {
    code = `tmp_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`
  } while (existing.has(code))
  return code
}

// 新增表格配置
const handleAddTable = async () => {
  if (!props.portalName) {
    message.warning('请先选择一个表格配置')
    return
  }
  const newTable: PortalTableVO = {
    portalName: props.portalName,
    tableCode: buildDraftTableCode(),
    filterWidth: 260,
    paddingTh: 2,
    paddingTd: 7,
    status: '1',
  }
  saving.value = true
  try {
    const res = await addPortalTable(newTable)
    if (res.payload) {
      message.success('新增成功')
      await loadTableList()
      // 选中新创建的配置: 优先按接口返回 id, 兼容 payload 直接是 id 的形态, 兜底按占位编码定位
      const newId = res.payload?.id || res.payload
      const newRecord = tableList.value.find((t) => t.id === newId)
        || tableList.value.find((t) => t.tableCode === newTable.tableCode && t.portalName === props.portalName)
      if (newRecord) {
        handleSelectTable(newRecord)
      }
    }
  } catch (error) {
    console.error('新增失败:', error)
  } finally {
    saving.value = false
  }
}

// tabItems 成员关系导出: tableId 是环境内主键, 跨系统不一致, 导出时为每项补 tableCode 字符串,
// 导入侧按编码还原成员, 避免按 id 匹配错乱
const buildExportTabItems = (raw?: string) => {
  if (!raw) return raw
  try {
    const parsed = JSON.parse(raw)
    if (!Array.isArray(parsed)) return raw
    return JSON.stringify(parsed.map((it: any) => {
      const code = tableList.value.find((t) => t.id === Number(it?.tableId))?.tableCode
      return code ? { ...it, tableCode: code } : it
    }))
  } catch (e) {
    console.warn('解析 tabItems 失败:', e)
    return raw
  }
}

// 导入侧 tabItems 成员还原: 优先按导出时写入的 tableCode 字符串匹配目标表格,
// 老格式(仅 tableId)退而用文件内 源id→编码 映射; 匹配不上的成员丢弃, 绝不按源环境 id 错配;
// json 为 undefined 表示无需回写(文件无有效成员结构, 保留目标现状)
const remapTabItems = (
  raw: string,
  sourceIdToCode: Map<number, string>,
  codeToTargetId: Map<string, number>
): { json?: string; dropped: number } => {
  let parsed: any[] = []
  try {
    const obj = JSON.parse(raw)
    if (Array.isArray(obj)) parsed = obj
  } catch (e) {
    console.warn('解析 tabItems 失败:', e)
    return { json: undefined, dropped: 0 }
  }
  // 显式空数组 = 源端已解除 Tab 组, 回写 '[]' 同步清掉目标旧值
  if (parsed.length === 0) return { json: '[]', dropped: 0 }
  const entries: Array<Record<string, any>> = []
  let dropped = 0
  for (const it of parsed) {
    const code = it?.tableCode || sourceIdToCode.get(Number(it?.tableId))
    const targetId = code ? codeToTargetId.get(code) : undefined
    if (targetId != null) {
      const entry: Record<string, any> = { tableId: targetId }
      if (it?.label) entry.label = it.label
      if (it?.order != null) entry.order = it.order
      entries.push(entry)
    } else {
      dropped++
    }
  }
  return { json: JSON.stringify(entries), dropped }
}

// 组装单个表格的导出数据(基础配置+筛选器+透视列)
const buildTableExportItem = async (table: PortalTableVO) => {
  // pageSize 拉大避免筛选器被分页截断; payload 兼容数组与分页对象两种结构
  const filters = await getPortalTableFilterList(table.id!, false, false, false, 1000)
  const filterRows: any[] = Array.isArray(filters?.payload)
    ? filters.payload
    : (filters?.payload?.records || [])
  const pivotColumnsRes = await getPortalPivotColumnList(table.id!, false, false, false)
  return {
    table: { ...table, tabItems: buildExportTabItems(table.tabItems) },
    filters: filterRows,
    pivotColumns: (pivotColumnsRes?.payload?.records || []).map((c: any) => c)
  }
}

// 下载报表配置文件(scope: all=dataset全量 / single=单个表格)
const downloadReportFile = (data: any[], scope: 'all' | 'single') => {
  const suffix = scope === 'single' && selectedTable.value?.tableCode
    ? `-${selectedTable.value.tableCode}`
    : ''
  downloadJsonConfig(`${props.portalName}-报表配置${suffix}`, {
    type: 'report',
    portalName: props.portalName,
    exportTime: new Date().toISOString(),
    // 自带字段清单签名: 导入时据此判断能否把"文件里没给值"当成"该项应为空"
    tableFields: [...REPORT_TABLE_SYNC_FIELDS],
    data
  })
  message.success('导出成功')
}

// 导出全部报表配置(dataset 级, 左侧列表入口)
const handleExportReportConfig = async () => {
  if (!tableList.value.length) {
    message.warning('暂无可导出的报表配置')
    return
  }
  reportExporting.value = true
  try {
    const exportData = await Promise.all(tableList.value.map((t) => buildTableExportItem(t)))
    downloadReportFile(exportData, 'all')
  } catch (error: any) {
    message.error('导出失败: ' + (error?.message || '未知错误'))
  } finally {
    reportExporting.value = false
  }
}

// 导出当前选中表格(表格级, 右侧入口)
const handleExportSingleReportConfig = async () => {
  if (!selectedTable.value?.id) {
    message.warning('请先选择一个表格配置')
    return
  }
  reportExporting.value = true
  try {
    downloadReportFile([await buildTableExportItem(selectedTable.value)], 'single')
  } catch (error: any) {
    message.error('导出失败: ' + (error?.message || '未知错误'))
  } finally {
    reportExporting.value = false
  }
}

// 预览当前选中表格配置：弹框内挂运行态 table.vue 按 tableCode 渲染真实数据（读的是已保存配置）
const previewVisible = ref(false)
const previewTableCode = ref('')
const previewSeq = ref(0)

const handlePreviewConfig = () => {
  const code = selectedTable.value?.tableCode
  if (!code) {
    message.warning('该配置还没有 tableCode，请先保存基础配置')
    return
  }
  previewTableCode.value = code
  previewSeq.value++
  previewVisible.value = true
}

// 导入报表配置(文件由基础配置面板选择后传入)
const handleImportReportConfig = async (file: File) => {
  try {
    const parsed = await readJsonFile(file)
    // 校验文件类型, 避免误导入其他类型的配置 JSON(如指标配置)
    if (parsed?.type !== 'report') {
      message.warning('不是有效的报表配置文件')
      return
    }
    const importData = parsed.data || []
    if (!Array.isArray(importData) || importData.length === 0) {
      message.warning('文件中没有可导入的报表配置')
      return
    }
    // 目标 portal 优先取当前页面, 支持跨页面/跨环境导入
    const portalName = props.portalName || parsed.portalName
    if (!portalName) {
      message.warning('无法确定目标表格名称')
      return
    }
    // 字段清单与当前 schema 完全一致才敢"以文件为准"清空; 缺签名或清单不符一律视为旧文件, 保持目标环境原值
    const fileFields: string[] = Array.isArray(parsed.tableFields)
      ? [...parsed.tableFields].map(String).sort()
      : []
    const syncTableFields = fileFields.join('|') === [...REPORT_TABLE_SYNC_FIELDS].sort().join('|')
    Modal.confirm({
      title: '确认导入',
      content: `将导入 ${importData.length} 个报表配置到「${portalName}」，文件中未包含的筛选器/透视列将被删除` +
        (syncTableFields
          ? '，表格配置以文件为准（文件里为空的字段将被清空），确认继续？'
          : '（旧版文件：文件里没有的表格字段将保持目标环境原值），确认继续？'),
      okText: '确认导入',
      cancelText: '取消',
      onOk: async () => {
        reportImporting.value = true
        try {
          let added = 0, updated = 0, fieldCleared = 0
          const filterStat = { added: 0, updated: 0, deleted: 0 }
          const pivotStat = { added: 0, updated: 0, deleted: 0 }
          // 构建已有表查重映射: tableCode → existing table
          const existingTableMap = new Map<string, PortalTableVO>()
          tableList.value.forEach(t => {
            if (t.tableCode) existingTableMap.set(t.tableCode, t)
          })
          // 源环境 id → 编码(仅文件内表格), 供老格式 tabItems(只带 tableId)还原成员编码
          const sourceIdToCode = new Map<number, string>()
          importData.forEach((item: any) => {
            if (item?.table?.id != null && item?.table?.tableCode) {
              sourceIdToCode.set(Number(item.table.id), item.table.tableCode)
            }
          })
          // 编码 → 目标环境 id: 先铺目标已有表格(含未随文件导出的成员), 导入过程再补新增表
          const codeToTargetId = new Map<string, number>()
          tableList.value.forEach(t => {
            if (t.tableCode && t.id != null) codeToTargetId.set(t.tableCode, t.id)
          })
          // tabItems 成员可能指向文件内其它表格, 需等全部表落库后二次回写
          const pendingTabItems: Array<{ tableId: number; raw: string }> = []
          for (const item of importData) {
            const tableData = { ...item.table }
            delete tableData.id
            delete tableData.filterCount
            // tabItems 带源环境 id, 先剥离, 落库后按表格编码回写
            const rawTabItems = tableData.tabItems
            delete tableData.tabItems
            // 强制归属目标 portal, 避免带入源环境旧值
            tableData.portalName = portalName
            // 以文件为准: 文件里缺失/为 null 的表格级配置归一化成空串, 让 updateById 真正写入"清空"
            // (不传字段时 MyBatis-Plus 的 NOT_NULL 策略会跳过, 目标环境会残留旧配置)
            if (syncTableFields) {
              REPORT_TABLE_SYNC_FIELDS.forEach((field) => {
                if (tableData[field] === undefined || tableData[field] === null) {
                  tableData[field] = ''
                  fieldCleared++
                }
              })
            }
            const tableCode = tableData.tableCode
            const existingTable = tableCode ? existingTableMap.get(tableCode) : null
            let tableId: number
            if (existingTable?.id) {
              // 已存在 → 更新
              await updatePortalTable({ ...tableData, id: existingTable.id }, false, false, false)
              tableId = existingTable.id
              updated++
            } else {
              // 不存在 → 新增
              const newTable = await addPortalTable(tableData, false, false, false)
              tableId = newTable.payload?.id || newTable.payload
              added++
            }
            if (tableCode) codeToTargetId.set(tableCode, tableId)
            if (rawTabItems) pendingTabItems.push({ tableId, raw: rawTabItems })
            // 全量同步筛选器/透视列(以文件为准, 文件外的多余项删除)
            await syncFiltersToTable(tableId, item.filters, filterStat)
            await syncPivotColumnsToTable(tableId, item.pivotColumns, pivotStat)
          }
          // 二次回写 tabItems: 成员按表格编码字符串匹配目标 id(不同系统 id 不一致, 按 id 匹配会错乱)
          let tabDropped = 0
          for (const pending of pendingTabItems) {
            const { json, dropped } = remapTabItems(pending.raw, sourceIdToCode, codeToTargetId)
            tabDropped += dropped
            if (json !== undefined) {
              await updatePortalTable({ id: pending.tableId, tabItems: json }, false, false, false)
            }
          }
          message.success(`导入完成：表新增 ${added} / 更新 ${updated}，` +
            `筛选器新增 ${filterStat.added} / 更新 ${filterStat.updated} / 删除 ${filterStat.deleted}，` +
            `透视列新增 ${pivotStat.added} / 更新 ${pivotStat.updated} / 删除 ${pivotStat.deleted}` +
            (tabDropped > 0 ? `，Tab成员在目标环境不存在已丢弃 ${tabDropped}` : '') +
            (syncTableFields ? `，表格级空字段按文件清空 ${fieldCleared} 项` : ''))
          // 刷新列表
          await loadTableList()
        } catch (error: any) {
          message.error('导入失败: ' + (error?.message || '未知错误'))
        } finally {
          reportImporting.value = false
        }
      }
    })
  } catch (error: any) {
    message.error('文件解析失败，请确保是有效的JSON文件')
  }
}

// 全量同步筛选器到指定表格(以传入列表为准, 文件外的多余项删除; 只删有编码可匹配的, 无编码的保守保留)
const syncFiltersToTable = async (tableId: number, filters: any[] | undefined, stat: { added: number; updated: number; deleted: number }) => {
  if (!Array.isArray(filters)) return
  // 查重：获取已有筛选器(pageSize 拉大避免截断导致误删; payload 兼容数组与分页对象)
  const existingFiltersRes = await getPortalTableFilterList(tableId, false, false, false, 1000)
  const existingFilters: PortalTableFilterVO[] = Array.isArray(existingFiltersRes?.payload)
    ? existingFiltersRes.payload
    : (existingFiltersRes?.payload?.records || [])
  const filterMap = new Map<string, PortalTableFilterVO>()
  const duplicateFilterIds = new Set<number>()
  existingFilters.forEach(ef => {
    if (!ef.code || !ef.id) return
    // 库里已存在同 code 的重复筛选器时只保留第一条参与更新, 其余随本次导入删除(自愈清重)
    if (filterMap.has(ef.code)) duplicateFilterIds.add(ef.id)
    else filterMap.set(ef.code, ef)
  })
  const importFilterCodes = new Set(filters.map((f: any) => f.code).filter(Boolean))
  const staleFilterIds = existingFilters
    .filter(ef => ef.id && ((ef.code && !importFilterCodes.has(ef.code)) || duplicateFilterIds.has(ef.id!)))
    .map(ef => ef.id!)
  if (staleFilterIds.length) {
    await deletePortalTableFilterList(staleFilterIds, false, false, false)
    stat.deleted += staleFilterIds.length
  }
  for (const f of filters) {
    // 移除源环境 id，避免跨环境导入时带入旧ID
    const { id: _srcFilterId, ...filterData } = f
    const existingFilter = f.code ? filterMap.get(f.code) : null
    if (existingFilter?.id) {
      await updatePortalTableFilter({ ...filterData, id: existingFilter.id, tableId }, false, false, false)
      stat.updated++
    } else {
      await addPortalTableFilter({ ...filterData, tableId }, false, false, false)
      stat.added++
    }
  }
}

// 全量同步透视列到指定表格(以传入列表为准, 文件外的多余项删除; 只删有列标识可匹配的)
const syncPivotColumnsToTable = async (tableId: number, pivotColumns: any[] | undefined, stat: { added: number; updated: number; deleted: number }) => {
  if (!Array.isArray(pivotColumns)) return
  // pageSize 拉大避免列多时截断: 拉不全会让窗口外旧列被重复 add 且永远删不到(与筛选器同步同款防截断)
  const existingPivotRes = await getPortalPivotColumnList(tableId, false, false, false, 1000)
  const existingPivots: PortalPivotColumnVO[] = existingPivotRes?.payload?.records || []
  const pivotMap = new Map<string, PortalPivotColumnVO>()
  const duplicatePivotIds = new Set<number>()
  existingPivots.forEach(ep => {
    if (!ep.itemValue || !ep.id) return
    // 库里已存在同 itemValue 的重复列时只保留第一条参与更新, 其余随本次导入删除(自愈清重)
    if (pivotMap.has(ep.itemValue)) duplicatePivotIds.add(ep.id)
    else pivotMap.set(ep.itemValue, ep)
  })
  const importPivotValues = new Set(pivotColumns.map((c: any) => c.itemValue).filter(Boolean))
  for (const ep of existingPivots) {
    if (!ep.id) continue
    const isDuplicate = duplicatePivotIds.has(ep.id)
    const isStale = ep.itemValue && !importPivotValues.has(ep.itemValue)
    if (!isDuplicate && !isStale) continue
    await deletePortalPivotColumn(ep.id, false, false, false)
    stat.deleted++
  }
  for (const c of pivotColumns) {
    const { id: _srcPivotId, ...pivotData } = c
    const existingPivot = c.itemValue ? pivotMap.get(c.itemValue) : null
    if (existingPivot?.id) {
      await updatePortalPivotColumn({ ...pivotData, id: existingPivot.id, tableId }, false, false, false)
      stat.updated++
    } else {
      await addPortalPivotColumn({ ...pivotData, tableId }, false, false, false)
      stat.added++
    }
  }
}

// 导入到当前选中表格(表格级, 右侧入口): 只覆盖该表格基础配置/筛选器/透视列, 不新增不删除表格
const handleImportSingleReportConfig = async (file: File) => {
  if (!selectedTable.value?.id) {
    message.warning('请先选择一个表格配置')
    return
  }
  let parsed: any
  try {
    parsed = await readJsonFile(file)
  } catch (error: any) {
    message.error('文件解析失败，请确保是有效的JSON文件')
    return
  }
  // 校验文件类型, 避免误导入其他类型的配置 JSON(如指标配置)
  if (parsed?.type !== 'report') {
    message.warning('不是有效的报表配置文件')
    return
  }
  const importData = parsed.data || []
  if (!Array.isArray(importData) || importData.length === 0) {
    message.warning('文件中没有可导入的报表配置')
    return
  }
  const first = importData[0]
  if (importData.length > 1) {
    message.info(`文件含 ${importData.length} 个表格配置，将只应用第 1 个（${first.table?.tableCode || '未命名'}）`)
  }
  const target = selectedTable.value
  Modal.confirm({
    title: '确认导入到本表格',
    content: `将把文件中「${first.table?.tableCode || '未命名'}」的基础配置/筛选器/透视列应用到当前表格「${target.tableCode || '未命名'}」，不影响其它表格配置，确认继续？`,
    okText: '确认导入',
    cancelText: '取消',
    onOk: async () => {
      reportImporting.value = true
      try {
        const tableData = { ...first.table }
        delete tableData.id
        delete tableData.filterCount
        // 身份与页面级字段保留目标表格自身: 归属(portalName)、路由抓手(tableCode)、Tab组关系(tabItems)
        tableData.portalName = props.portalName || target.portalName
        tableData.tableCode = target.tableCode
        tableData.tabItems = target.tabItems
        await updatePortalTable({ ...tableData, id: target.id }, false, false, false)
        const filterStat = { added: 0, updated: 0, deleted: 0 }
        const pivotStat = { added: 0, updated: 0, deleted: 0 }
        await syncFiltersToTable(target.id!, first.filters, filterStat)
        await syncPivotColumnsToTable(target.id!, first.pivotColumns, pivotStat)
        message.success(`导入完成：筛选器新增 ${filterStat.added} / 更新 ${filterStat.updated} / 删除 ${filterStat.deleted}，` +
          `透视列新增 ${pivotStat.added} / 更新 ${pivotStat.updated} / 删除 ${pivotStat.deleted}`)
        await loadTableList()
        // 列表刷新后把选中项指向新对象, 避免面板继续编辑写到旧引用
        const refreshed = tableList.value.find(t => t.id === target.id)
        if (refreshed) selectedTable.value = refreshed
      } catch (error: any) {
        message.error('导入失败: ' + (error?.message || '未知错误'))
      } finally {
        reportImporting.value = false
      }
    }
  })
}

// 全量导入文件选择(左侧入口, 实现委托 handleImportReportConfig)
const allFileInputRef = ref<HTMLInputElement | null>(null)
const handleAllFileChange = (event: Event) => {
  const target = event.target as HTMLInputElement
  const file = target.files?.[0]
  if (!file) return
  target.value = ''
  handleImportReportConfig(file)
}

// 删除表格配置
const handleDeleteTable = async (table: PortalTableVO) => {
  try {
    await deletePortalTable(table.id!)
    message.success('删除成功')
    if (selectedTable.value?.id === table.id) {
      selectedTable.value = null
    }
    await loadTableList()
  } catch (error) {
    console.error('删除失败:', error)
  }
}

// 取消
const handleCancel = () => {
  visible.value = false
}
</script>

<style scoped lang="less">
.table-config-container {
  display: flex;
  gap: 16px;
  height: 100%;
}

.table-list-panel {
  width: 300px;
  border: 1px solid #e8e8e8;
  border-radius: 8px;
  display: flex;
  flex-direction: column;
  flex-shrink: 0;
}

.panel-header {
  padding: 12px 16px;
  border-bottom: 1px solid var(--border-subtle);
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-weight: 500;
  background: var(--bg-hover);
  border-radius: 8px 8px 0 0;
}

// 两行头部: 第一行标题+新增, 第二行全量导入/导出
.panel-header-col {
  flex-direction: column;
  align-items: stretch;
  gap: 8px;

  .panel-header-row {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 8px;
  }
}

.panel-content {
  flex: 1;
  overflow-y: auto;
  padding: 8px;
}

.table-search-row {
  padding: 0 8px 4px;
}

.table-item {
  padding: 10px 12px;
  border-radius: 6px;
  cursor: pointer;
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 4px;
  transition: all 0.2s;

  &:hover {
    background: #f5f5f5;
  }

  &.active {
    background: var(--accent-soft);
    border: 1px solid var(--accent);
  }
}

.table-item-content {
  flex: 1;
  min-width: 0;
}

.table-name {
  font-weight: 500;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.table-info {
  font-size: 12px;
  color: var(--text-tertiary);
  margin-top: 4px;
}

.table-remark {
  font-size: 12px;
  color: var(--text-tertiary);
  margin-top: 2px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.table-item-actions {
  flex-shrink: 0;
}

.config-detail-panel {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  // tab 布局后各配置域独立擑满高度，无需外层滚动
  overflow: hidden;
}

// 配置域三 tab 布局：tab 内容擑满剩余高度
.config-tabs {
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;

  :deep(.ant-tabs-nav) {
    margin-bottom: 12px;
  }

  :deep(.ant-tabs-content-holder) {
    flex: 1;
    min-height: 0;
    overflow: hidden;
  }

  :deep(.ant-tabs-content) {
    height: 100%;
  }

  :deep(.ant-tabs-tabpane) {
    height: 100%;
    display: flex;
    flex-direction: column;
    overflow: hidden;
  }
}

.preview-host {
  height: 100%;
  overflow: hidden;

  // 运行态外壳整条高度链按视口写死(dark.css 把 .ant-layout 顶成 100vh、.dark-dialog 100vh-20px、
  // .dialog-info 固定 850px)，弹框内底部连同表格横向滚动条被裁在框外 ⇒ 整链改为撑满宿主，滚动交给 .dialog-info
  :deep(.ant-layout),
  :deep(.ant-layout-has-sider) {
    height: 100% !important;
  }

  :deep(.desc-wrapper) {
    height: 100%;
  }

  :deep(.dark-dialog) {
    height: 100%;
    display: flex;
    flex-direction: column;

    // 大屏外壳的 35px 居中标题在弹框里纯属占高：弹框自带「配置预览 - 表格编码」抬头
    .title {
      display: none;
    }

    // 原样式是 .dark-dialog .dialog-info 两层嵌套，覆盖须同层级才压得住权重
    .dialog-info {
      flex: 1;
      height: auto;
      min-height: 0;
      margin: 0 auto;
      transform: none;
    }
  }
}
</style>

<style lang="less">
// 全屏外壳: wrap 挂 body 在 scoped 子树外, 须全局块; body 弹性撑满供内部 height:100% 落地
.portal-table-config-full {
  .ant-modal {
    max-width: 100%;
    top: 0;
    margin: 0;
    padding-bottom: 0;
  }

  .ant-modal-content {
    height: 100vh;
    display: flex;
    flex-direction: column;
    border-radius: 0;
  }

  .ant-modal-body {
    flex: 1;
    min-height: 0;
    overflow: hidden;
  }
}
</style>
