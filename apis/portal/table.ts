// ==================== Portal Table Configuration API ====================
// DarkTable 配置相关接口
// ============================================================

import { baseDomain, buildGetApiByType, buildPostApiByType } from '@/framework/apis'
import { request } from '@/framework/network/request'

export interface IdOrderReqVO {
  /** id */
  id?: object
  /** 显示顺序 */
  showOrder?: number
}

export interface PortalTableVO {
  /** 左侧筛选栏的宽度 */
  filterWidth?: number
  /** 主键 ID */
  id?: number
  /** 筛选条目间隔 */
  paddingTd?: number
  /** 标题间隔 */
  paddingTh?: number
  /** 表格配置名称 */
  portalName?: string
  /** 状态 */
  status?: string
  /** 表格 code */
  tableCode?: string
  /** 报表标题(显示用, 空则回落 tableCode) */
  title?: string
  /** 报表备注 */
  remark?: string
  /** 整表钻取目标表格编码: 点本表任意单元格打开该透视报表并叠加本格条件; 未配/目标失效/成环=本表明细行 */
  drillTableCode?: string
  /** 要排除显示的列 */
  filterColumns?: string
  /** 是否可以下载 */
  downloadAble?: string
  /** 是否透视报表模式 */
  pivotMode?: string
  /** 透视行维度字段(逗号分隔) */
  groupByFields?: string
  /** 透视度量列配置JSON */
  pivotMeasures?: string
  /** 透视度量布局: col=度量作为列(默认), row=度量作为行 */
  pivotMeasureLayout?: string
  /** 透视合计列位置(仅row布局生效): first=靠前 last=靠后(默认); pivotRow 布局另支持 none=不显示组内小计行 */
  pivotTotalPos?: string
  /** 透视总计行(最底汇总行): 空=跟随Portal配置(summary) 1=显示 0=隐藏 */
  pivotSummaryShow?: string
  /** Tab成员JSON(仅宿主): [{tableId,label,order}], 非空=多Tab页面(宿主=路由抓手,筛选栏归属) */
  tabItems?: string
  /** 默认排序JSON: [{property,type}] type 0=正序 1=倒序, 空数组=不排序(透视模式取行维度/聚合度量) */
  defaultSort?: string
  /** 表格常驻条件JSON({andOr,conditionList}, 与 sys_portal.default_condition 同构, 支持 ${var} 条件变量); 多Tab页面按成员各自生效 */
  fixedCondition?: string
}

/**
 * 报表配置 JSON 的"以文件为准"字段清单(须保持字典序, 它同时是文件的 schema 签名)。
 * 排除项及原因: 数值列(filterWidth/paddingTh/paddingTd)空串会炸 Jackson;
 * id/portalName/tableCode 是身份与归属; status 清空破坏启停语义; tabItems 由导入的二次回写单独处理。
 * 新增表格级字符串配置列时在这里登记。
 */
export const REPORT_TABLE_SYNC_FIELDS = [
  'defaultSort',
  'downloadAble',
  'drillTableCode',
  'filterColumns',
  'fixedCondition',
  'groupByFields',
  'pivotMeasureLayout',
  'pivotMeasures',
  'pivotMode',
  'pivotSummaryShow',
  'pivotTotalPos',
  'remark',
  'title'
]

export interface PortalPivotColumnVO {
  /** 主键 ID */
  id?: number
  /** table_id */
  tableId?: number
  /** 列标识 */
  itemValue?: string
  /** 表头名称 */
  itemName?: string
  /** 列条件json */
  condition?: string
  /** 显示顺序 */
  displayOrder?: number
  /** 状态 */
  status?: string
  /** 父链路径JSON(叶子列多层父表头 label 链, 自外向内; 仅 row 树形表头使用) */
  groupPath?: string
  /** 列级钻取目标表格编码(空=跟随整表 drillTableCode); 单格优先级: 透视列 > 度量列 > 整表 */
  drillTableCode?: string
}

/** 透视度量列 */
export interface PivotMeasureVO {
  /** 度量字段名（ratio 时仅作输出键, 取数走分子/分母字段） */
  field: string
  /** 列输出键: 同字段多条件各出一列时区分用(缺省=field), 只作列别名后半段, 不参与取数 */
  key?: string
  /** 度量自身条件 JSON({andOr, conditionList}): 与透视列条件按「且」叠加, 只统计命中行 */
  condition?: string
  /** 父链路径 JSON(string[] 自外向内): 给度量列加多层级父表头, 叶子标题仍是度量显示名 */
  groupPath?: string
  /** 度量显示名 */
  label?: string
  /** 列注释: 悬停表头问号显示, 只给前端渲染用, 后端整串存取不解析 */
  desc?: string
  /** 聚合方式 sum/count/countDistinct/avg/min/max/ratio */
  agg?: string
  /** 比率聚合分子字段(agg=ratio 时必填) */
  numerator?: string
  /** 比率聚合分母字段(agg=ratio 时必填) */
  denominator?: string
  /** 比率分子腿聚合方式(agg=ratio 时可选, 不配=sum) */
  numeratorAgg?: string
  /** 比率分母腿聚合方式(agg=ratio 时可选, 不配=sum; 组内恒定目标值配 max, 防 sum 分母随行数放大) */
  denominatorAgg?: string
  /** 比率显示形式(agg=ratio 时可选, 缺省/true=×100 加%号; false=直接显示商(千分位最多4位小数), 服务于"除出来即值"的分值/单耗类比率 */
  ratioPercent?: boolean
  /** 是否右锁定(s-table 两边同时锁定会异常, 与行维度左锁定互斥) */
  fixed?: boolean
  /** 聚合列左锁定(与行维度左锁同侧, 仅 col 布局生效; 需按列顺序处于左侧连续锁定前缀内) */
  fixedLeft?: boolean
  /** 聚合列显示位置锚点: '__START__'=行维度之前 / 某行维度字段名=插在该维度列之后 / 空=排在全部行维度之后(旧行为) */
  colAfter?: string
  /**
   * 钻取时是否隐藏该度量列为 0/NULL 的明细行(仅 agg=sum 生效)
   * 用途: dws 型宽表一行一发生额, 无发生额的占位行钻出来是噪音; sum 去掉 0/NULL 行合计仍恒等,
   * 其余聚合(count/countDistinct/avg/min/max)过滤会破坏与单元格数字的对齐, 配置了也不生效
   */
  hideZero?: boolean
  /** 钻取目标表格编码(空=跟随整表 drillTableCode): 该度量列单元格优先跳此透视报表; 同格透视列也有配置时以透视列为准 */
  drillTableCode?: string
}

/** 透视聚合查询请求 */
export interface PivotReqVO {
  /** 查询条件 */
  condition?: any
  /** 聚合后过滤(HAVING)：property 只能引用本次输出别名(行维度字段名或 ${列标识}__${度量字段})，后端按白名单校验 */
  havingCondition?: any
  /** 聚合后行排序(作用于 group by 后的结果, 区别于 condition 内层数据排序) */
  sortList?: Array<{ property: string, type: number }>
  /** 行维度列 */
  groupColumns: Array<{ value: string, label: string }>
  /** 父表头列 */
  pivotColumns: Array<{ value: string, label: string, condition: any }>
  /** 度量列 */
  measures: Array<PivotMeasureVO>
}

export interface PortalTableFilterVO {
  /** 是否允许清空 */
  allowClear?: string
  /** 筛选条件 */
  condition?: string
  /** 默认值 */
  defaultValue?: string
  /** 字典项 */
  dictCode?: string
  /** 显示顺序 */
  displayOrder?: number
  /** 筛选条目类型 */
  filterType?: string
  /** 日期值格式（日期类筛选项下发后端的值格式，空=YYYY-MM-DD） */
  valueFormat?: string
  /** 主键 ID */
  id?: number
  /** 筛选条目编码 */
  code?: string
  /** 筛选条目标签 */
  label?: string
  /** 是否多选 */
  multiple?: string
  /** 占位文本 */
  placeholder?: string
  /** 状态 */
  status?: string
  /** table_id */
  tableId?: number
}

// ==================== Portal Table 基础配置接口 ====================

/**
 * 根据 portalId 获取表格配置列表
 * @api POST /admin/portal/table/advanced/query
 */
export const getPortalTableList = (portalName: string | undefined, showSuccess = false, showLoading = false, showErr = true) => {
  const api = buildPostApiByType('/admin/portal/table/advanced/query', '')
  return request(api, {}, {
    condition: {
      conditionList: [{ property: 'portalName', relation: 1, value: [portalName] }]
    }, pageSize: 100
  }, showSuccess, showLoading, showErr)
}

/**
 * 根据 tableCode 获取表格配置列表
 * @api POST /admin/portal/table/advanced/query
 */
export const getPortalTableByCode = (tableCode: string | undefined, showSuccess = false, showLoading = false, showErr = true) => {
  const api = buildPostApiByType('/admin/portal/table/general/select', '')
  return request(api, {}, {
    conditionList: [{ property: 'tableCode', relation: 1, value: [tableCode] }]
  }, showSuccess, showLoading, showErr)
}

/**
 * 根据 id 获取表格配置详情
 * @api GET /admin/portal/table/id
 */
export const getPortalTableById = (id: number, showSuccess = false, showLoading = false, showErr = true) => {
  const api = buildGetApiByType('/admin/portal/table/id', '')
  return request(api, { id }, {}, showSuccess, showLoading, showErr)
}

/**
 * 新增表格配置
 * @api POST /admin/portal/table/insert
 */
export const addPortalTable = (data: PortalTableVO, showSuccess = true, showLoading = false, showErr = true) => {
  const api = buildPostApiByType('/admin/portal/table/insert', '')
  return request(api, {}, data, showSuccess, showLoading, showErr)
}

/**
 * 更新表格配置
 * @api POST /admin/portal/table/update
 */
export const updatePortalTable = (data: PortalTableVO, showSuccess = true, showLoading = false, showErr = true) => {
  const api = buildPostApiByType('/admin/portal/table/update', '')
  return request(api, {}, data, showSuccess, showLoading, showErr)
}

/**
 * 删除表格配置
 * @api POST /admin/portal/table/delete
 */
export const deletePortalTable = (id: number, showSuccess = true, showLoading = false, showErr = true) => {
  const api = buildPostApiByType('/admin/portal/table/delete', '')
  return request(api, {}, { id }, showSuccess, showLoading, showErr)
}

// ==================== Portal Table Filter 筛选项配置接口 ====================

/**
 * 根据 tableId 获取筛选项配置列表
 * @api POST /admin/portal/table/filter/advanced/query
 */
export const getPortalTableFilterList = (tableId: number, showSuccess = false, showLoading = false, showErr = true, pageSize = 100) => {
  const api = buildPostApiByType('/admin/portal/table/filter/advanced/query', '')
  return request(api, {}, {
    condition: {
      conditionList: [{ property: 'tableId', relation: 1, value: [tableId] }]
    }, sortList: [{ property: 'displayOrder', type: 0 }], pageSize
  }, showSuccess, showLoading, showErr)
}

/**
 * 根据 id 获取筛选项配置详情
 * @api GET /admin/portal/table/filter/id
 */
export const getPortalTableFilterById = (id: number, showSuccess = false, showLoading = false, showErr = true) => {
  const api = buildGetApiByType('/admin/portal/table/filter/id', '')
  return request(api, { id }, {}, showSuccess, showLoading, showErr)
}

/**
 * 新增筛选项配置
 * @api POST /admin/portal/table/filter/insert
 */
export const addPortalTableFilter = (data: PortalTableFilterVO, showSuccess = true, showLoading = false, showErr = true) => {
  const api = buildPostApiByType('/admin/portal/table/filter/insert', '')
  return request(api, {}, data, showSuccess, showLoading, showErr)
}

/**
 * 批量新增筛选项配置
 * @api POST /admin/portal/table/filter/insert/list
 */
export const addPortalTableFilterList = (data: PortalTableFilterVO[], showSuccess = true, showLoading = false, showErr = true) => {
  const api = buildPostApiByType('/admin/portal/table/filter/insert/list', '')
  return request(api, {}, data, showSuccess, showLoading, showErr)
}

/**
 * 更新筛选项配置
 * @api POST /admin/portal/table/filter/update
 */
export const updatePortalTableFilter = (data: PortalTableFilterVO, showSuccess = true, showLoading = false, showErr = true) => {
  const api = buildPostApiByType('/admin/portal/table/filter/update', '')
  return request(api, {}, data, showSuccess, showLoading, showErr)
}

/**
 * 删除筛选项配置
 * @api POST /admin/portal/table/filter/delete
 */
export const deletePortalTableFilter = (id: number, showSuccess = true, showLoading = false, showErr = true) => {
  const api = buildPostApiByType('/admin/portal/table/filter/delete', '')
  return request(api, {}, { id }, showSuccess, showLoading, showErr)
}

/**
 * 批量删除筛选项配置
 * @api POST /admin/portal/table/filter/delete/list
 */
export const deletePortalTableFilterList = (ids: number[], showSuccess = true, showLoading = false, showErr = true) => {
  const api = buildPostApiByType('/admin/portal/table/filter/delete/list', '')
  return request(api, {}, ids, showSuccess, showLoading, showErr)
}

/**
 * 更新筛选项排序
 * @api POST /admin/portal/table/filter/order/update
 */
export const updatePortalTableFilterOrder = (data: IdOrderReqVO[], showSuccess = true, showLoading = false, showErr = true) => {
  const api = buildPostApiByType('/admin/portal/table/filter/order/update', '')
  return request(api, {}, data, showSuccess, showLoading, showErr)
}

// ==================== Portal Pivot Column 透视列配置接口 ====================

/**
 * 根据 tableId 获取透视列配置列表
 * @api POST /admin/portal/table/pivot/column/advanced/query
 */
export const getPortalPivotColumnList = (tableId: number, showSuccess = false, showLoading = false, showErr = true, pageSize = 100) => {
  const api = buildPostApiByType('/admin/portal/table/pivot/column/advanced/query', '')
  return request(api, {}, {
    condition: {
      conditionList: [{ property: 'tableId', relation: 1, value: [tableId] }]
    }, sortList: [{ property: 'displayOrder', type: 0 }], pageSize
  }, showSuccess, showLoading, showErr)
}

/**
 * 新增透视列配置
 * @api POST /admin/portal/table/pivot/column/insert
 */
export const addPortalPivotColumn = (data: PortalPivotColumnVO, showSuccess = true, showLoading = false, showErr = true) => {
  const api = buildPostApiByType('/admin/portal/table/pivot/column/insert', '')
  return request(api, {}, data, showSuccess, showLoading, showErr)
}

/**
 * 批量新增透视列配置(单请求事务提交)
 * @api POST /admin/portal/table/pivot/column/insert/list
 */
export const addPortalPivotColumnList = (dataList: PortalPivotColumnVO[], showSuccess = true, showLoading = false, showErr = true) => {
  const api = buildPostApiByType('/admin/portal/table/pivot/column/insert/list', '')
  return request(api, {}, dataList, showSuccess, showLoading, showErr)
}

/**
 * 更新透视列配置
 * @api POST /admin/portal/table/pivot/column/update
 */
export const updatePortalPivotColumn = (data: PortalPivotColumnVO, showSuccess = true, showLoading = false, showErr = true) => {
  const api = buildPostApiByType('/admin/portal/table/pivot/column/update', '')
  return request(api, {}, data, showSuccess, showLoading, showErr)
}

/**
 * 批量更新透视列显示顺序
 * @api POST /admin/portal/table/pivot/column/order/update
 */
export const updatePortalPivotColumnOrder = (data: IdOrderReqVO[], showSuccess = true, showLoading = false, showErr = true) => {
  const api = buildPostApiByType('/admin/portal/table/pivot/column/order/update', '')
  return request(api, {}, data, showSuccess, showLoading, showErr)
}

/**
 * 删除透视列配置
 * @api POST /admin/portal/table/pivot/column/delete
 */
export const deletePortalPivotColumn = (id: number, showSuccess = true, showLoading = false, showErr = true) => {
  const api = buildPostApiByType('/admin/portal/table/pivot/column/delete', '')
  return request(api, {}, { id }, showSuccess, showLoading, showErr)
}

/**
 * 批量删除透视列配置
 * @api POST /admin/portal/table/pivot/column/delete/list
 */
export const deletePortalPivotColumnList = (ids: number[], showSuccess = true, showLoading = false, showErr = true) => {
  const api = buildPostApiByType('/admin/portal/table/pivot/column/delete/list', '')
  return request(api, {}, ids, showSuccess, showLoading, showErr)
}

// ==================== 透视聚合查询接口 ====================

/**
 * 透视聚合查询
 * @api POST {portalUrl}/pivot
 * @param portalUrl Portal 配置的访问地址(即实体域 url)
 * @param req 透视请求
 */
export const pivotQuery = (portalUrl: string, req: PivotReqVO, domain: string = baseDomain, showLoading = true) => {
  const api = buildPostApiByType('/pivot', portalUrl, domain)
  return request(api, {}, req, false, showLoading, true) as Promise<any>
}

// ==================== 类型导出 ====================
/**
 * 筛选类型枚举
 */
export const FILTER_TYPE_OPTIONS = [
  { label: '输入框', value: 'input' },
  { label: '下拉选择', value: 'select' },
  { label: '树形下拉列表', value: 'treeSelect' },
  { label: '日期选择', value: 'date' },
  { label: '日期范围选择', value: 'dateRange' },
  { label: '月份选择', value: 'month' },
  { label: '年份选择', value: 'year' },
  { label: '数字输入', value: 'number' }
]

/**
 * 日期类筛选项的值格式枚举（dayjs format，决定下发后端的日期字符串形态）
 */
export const VALUE_FORMAT_OPTIONS = [
  { label: 'YYYY-MM-DD（默认）', value: 'YYYY-MM-DD' },
  { label: 'YYYYMMDD', value: 'YYYYMMDD' },
  { label: 'YYYY-MM', value: 'YYYY-MM' },
  { label: 'YYYYMM', value: 'YYYYMM' },
  { label: 'YYYY', value: 'YYYY' }
]

/** 日期类筛选类型（值格式配置仅对这些类型生效） */
export const DATE_FILTER_TYPES = ['date', 'dateRange', 'week', 'month', 'year']

