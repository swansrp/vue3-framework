<script lang="ts" setup>
import { message } from 'ant-design-vue'
import type { Ref } from 'vue'
import { computed, nextTick, onMounted, ref, watch } from 'vue'
import { useRouter } from 'vue-router'


import FilterItems from './FilterItems.vue'
import PivotTable from './pivot.vue'

import {
  getPortalTableByCode,
  getPortalTableById,
  getPortalTableFilterList,
  PortalTableFilterVO,
  PortalTableVO
} from '@/framework/apis/portal/table'
import { ConditionListType } from '@/framework/components/common/AdvancedSearch/ConditionList/type'
import DarkTable from '@/framework/components/common/Content/DarkTable.vue'
import { FILTER_TYPE, QuerySortType } from '@/framework/components/common/Portal/type'
import PortalAdminJump from '@/framework/components/common/PortalAdminJump/index.vue'
import { parseUrlParams } from '@/framework/network/utils'
import { dictStore } from '@/framework/store/common'
import { useTreeStore } from '@/framework/store/common'
import { resolveConditionVariables, resolveDynamicVariable } from '@/framework/utils/common'
import { excelExportMultiSheet } from '@/framework/utils/excel'
import { columnToken, resolveMyHiddenTokens, RESOURCE_TYPE_PORTAL_COLUMN } from '@/framework/utils/portalColumnPerm'


interface Props {
  tableId?: string
  /** 主题: dark=深色外壳(DarkTable), light=浅色(原生 content-layout + Portal) */
  theme?: 'dark' | 'light'
}

const props = withDefaults(defineProps<Props>(), {
  tableId: undefined,
  theme: 'dark'
})

const dict = dictStore()
const treeDict = useTreeStore()

// 树形选项缓存
const treeOptionsCache = ref<Record<string, any[]>>({})

const { currentRoute } = useRouter()
const route = currentRoute.value
const pathArray = route.path.split('/')
const darkTableId: Ref<string> = ref(props.tableId || pathArray[pathArray.length - 1] as string)

// 字典选项缓存
const dictOptionsCache = ref<Record<string, Array<{ label: string, value: string }>>>({})

// 获取字典选项
const getDictOptions = async (dictCode: string) => {
  // 确保 dictOptionsCache 已初始化
  if (!dictOptionsCache.value) {
    dictOptionsCache.value = {}
  }
  
  if (dictOptionsCache.value[dictCode]) {
    return dictOptionsCache.value[dictCode]
  }

  try {
    const res = await dict.getDict(dictCode)
    const options = (res || []).map((item: any) => ({
      label: item.label || item.value,
      value: item.value
    }))
    dictOptionsCache.value[dictCode] = options
    // 强制触发响应式更新
    dictOptionsCache.value = { ...dictOptionsCache.value }
    return options
  } catch (error) {
    console.error(`获取字典 ${dictCode} 失败:`, error)
    return []
  }
}

// 获取下拉选项
const getSelectOptions = (dictCode: string | undefined) => {
  if (!dictCode) {
    return []
  }
  
  if (!dictOptionsCache.value) {
    return []
  }
  
  return dictOptionsCache.value[dictCode] || []
}

// 获取树形选项
const getTreeOptions = async (dictCode: string | undefined) => {
  if (!dictCode) {
    return []
  }
  
  // 检查缓存
  if (treeOptionsCache.value[dictCode]) {
    return treeOptionsCache.value[dictCode]
  }
  
  try {
    const treeData = await treeDict.getTree(dictCode)
    treeOptionsCache.value[dictCode] = treeData
    return treeData
  } catch (error) {
    console.error(`获取树形字典 ${dictCode} 失败:`, error)
    return []
  }
}

// 加载字典选项（用于下拉框聚焦时加载）
const loadDictOptions = async (dictCode: string | undefined) => {
  if (!dictCode) {
    return
  }
  
  if (!dictOptionsCache.value[dictCode]) {
    await getDictOptions(dictCode)
  }
}
// 加载字典选项（用于下拉框聚焦时加载）}
const portalTableConfig = ref<PortalTableVO | null>(null)
const filterConfigList = ref<PortalTableFilterVO[]>([])

// 表格列的 dataIndex 集合（用于 URL 参数匹配）
const columnDataIndexes = ref<Set<string>>(new Set())

// 筛选值状态
const filterValues = ref<Record<string, any>>({})

// URL 参数中不在 filterConfigList 里的额外条件
const urlExtraConditions = ref<ConditionListType[]>([])

// 表格组件引用
const tableRef = ref()

// 配置是否已加载完成
const configLoaded = ref(false)

// 将 URL 参数映射到筛选值
const mapUrlParamsToFilterValues = () => {
  const urlParams = parseUrlParams()
  
  // filterConfigList 为空时跳过
  if (!filterConfigList.value || filterConfigList.value.length === 0) {
    urlExtraConditions.value = []
    return
  }
  
  const filterCodes = new Set(filterConfigList.value.map(f => f.code))
  console.log('=======',filterCodes)
  const extraConditions: ConditionListType[] = []
  
  filterConfigList.value.forEach(filter => {
    const urlValue = urlParams[filter.code!]
    if (urlValue !== undefined && urlValue !== null && urlValue !== '') {
      filterValues.value[filter.code!] = urlValue
    }
  })
  
  // 处理不在 filterConfigList 中但匹配列名的 URL 参数
  Object.keys(urlParams).forEach(key => {
    // 跳过已在 filterConfigList 中的
    if (filterCodes.has(key)) {
      return
    }
    
    // 检查是否是表格列
    if (columnDataIndexes.value.has(key)) {
      const urlValue = urlParams[key]
      if (urlValue !== undefined && urlValue !== null && urlValue !== '') {
        // 构建 EQUAL 条件
        const value = Array.isArray(urlValue) ? urlValue : [urlValue]
        const condition = {
          relation: value.length > 1 ? FILTER_TYPE.IN : FILTER_TYPE.EQUAL,
          property: key,
          value: value
        }
        extraConditions.push(condition as ConditionListType)
      }
    } else {
      console.log(`URL参数 ${key} 不匹配任何列名，忽略`)
    }
  })
  
  urlExtraConditions.value = extraConditions
}

// 处理 DarkTable 配置加载完成事件
const onConfigLoaded = (_config: any, columnArray: any[]) => {
  configLoaded.value = true
  columnDataIndexes.value = new Set(columnArray.map((column: any) => column.dataIndex))
  // 重新处理 URL 参数映射
  mapUrlParamsToFilterValues()
}

// 加载 PortalTable 配置
const loadPortalTableConfig = async () => {
  if (!darkTableId.value) {
    return
  }

  try {
    // 先获取 PortalTable 基础配置
    const tableRes = await getPortalTableByCode(darkTableId.value)
    if(tableRes.payload) {
      portalTableConfig.value = tableRes.payload[0]
      // 运行态列权限：拉当前用户在该 portal 上的隐藏列 token
      ensureHiddenColumns(portalTableConfig.value!.portalName)

      // 多Tab页面: 入口记录配了 tabItems 即宿主, 异步拉成员配置(#table 插槽渲染; 未配置走现状单表)
      const tabItemList = parseTabItems(portalTableConfig.value!.tabItems)
      if (tabItemList.length > 0) {
        isGroupPage.value = true
        loadTabEntries(tabItemList)
      }

      // 获取筛选项配置
      const filterRes = await getPortalTableFilterList(portalTableConfig.value!.id!)
      if (filterRes?.payload?.records) {
        filterConfigList.value = filterRes.payload.records
        
        // 初始化筛选值
        filterConfigList.value.forEach((filter) => {
          if (filter.defaultValue) {
            // 解析内置时间变量并返回实际时间值（兜底+专项双模式）
            const resolvedValue = resolveDynamicVariable(filter.defaultValue)
            if (resolvedValue !== undefined) {
              // 多选下拉控件要数组值，配置里按逗号存 ⇒ 初始化时拆开
              filterValues.value[filter.code!] =
                filter.filterType === 'select' && filter.multiple === '1'
                  ? resolvedValue.split(',')
                  : resolvedValue
            }
          }
          // 预加载下拉选择类型的字典选项
          if (filter.filterType === 'select') {
            if (filter.dictCode) {
              loadDictOptions(filter.dictCode)
            }
          }
          // 预加载树形下拉选择类型的字典选项
          if (filter.filterType === 'treeSelect') {
            if (filter.dictCode) {
              getTreeOptions(filter.dictCode)
            }
          }
        })
        
        // 先处理 filterConfigList 中的 URL 参数
        // 列匹配需要等 DarkTable 加载完成后通过 onConfigLoaded 处理
        const urlParams = parseUrlParams()
        filterConfigList.value.forEach(filter => {
          const urlValue = urlParams[filter.code!]
          if (urlValue !== undefined && urlValue !== null && urlValue !== '') {
            filterValues.value[filter.code!] = urlValue
          }
        })
      }
    }
  } catch (error) {
    console.error('加载 PortalTable 配置失败:', error)
  }
}

// 判断是否是新格式的 condition（支持按字典值映射）
const isNewConditionFormat = (condition: any): condition is { default: any[], options: Record<string, any[]>, defaultAndOr?: string, optionsAndOr?: Record<string, string> } => {
  return condition && typeof condition === 'object' && 'default' in condition
}

// 可作为单个查询值的标量：空串是合法维度值，null/undefined 与嵌套数组/对象则不是
const isScalarValue = (value: any): boolean => value !== null && value !== undefined && typeof value !== 'object'

// 各关系类型拼装所需的最少值个数（与后端 PortalConditionDict.requiredValueCount 口径一致）
const requiredValueCount = (relation: any): number => {
  const type = Number(relation)
  if (type === FILTER_TYPE.NULL || type === FILTER_TYPE.NOT_NULL) {
    return 0
  }
  if (type === FILTER_TYPE.BETWEEN || type === FILTER_TYPE.NOT_BETWEEN) {
    return 2
  }
  return 1
}

// 条件值占位符（$1/$2…）展开为筛选项当前选中值
// - 仅单个 '$1'：展开为全部选中值（多选字典的 EQUAL/IN 须吃下整个数组，多值时调用方转 IN）
// - 其余（between 两槽 [$1,$2] 等）：按位置取第 N 个选中值，取不到的位置丢弃，
//   丢弃后个数不足由 normalizeCondition 兜底整条跳过，不会把字面 '$2' 发给后端
// - 占位符条件里的空串/null 槽位＝没填的格子（输入框清空后残留 ''），按未填剔除；
//   无占位符的条件不走这里，空串仍按合法维度值原样下发
const CONDITION_PLACEHOLDER_RE = /^\$\d+$/
const expandConditionPlaceholders = (valuesField: any[], value: any): any[] | null => {
  const hasPlaceholder = valuesField.some((v: any) => typeof v === 'string' && CONDITION_PLACEHOLDER_RE.test(v))
  if (!hasPlaceholder) {
    return null
  }
  const slots = valuesField.filter((v: any) => v !== '' && v !== null && v !== undefined)
  const actualValues = Array.isArray(value) ? value : [value]
  if (slots.length === 1 && slots[0] === '$1') {
    return actualValues
  }
  return slots
    .map((v: any) => (typeof v === 'string' && CONDITION_PLACEHOLDER_RE.test(v) ? actualValues[Number(v.slice(1)) - 1] : v))
    .filter((v: any) => v !== undefined)
}

/**
 * 下发前归一单条条件：清洗条件值并按关系类型校验个数
 * 筛选项配置(sys_portal_table_filter.condition)里的脏值（如 value:[[]]）会让后端拼出
 * `col = ` 这类残缺 SQL，数据库直接语法报错导致整张报表查询失败，故这类条件在前端就丢弃
 * @returns 归一后的条件；返回 undefined 表示该条件不可用，应整体跳过
 */
const normalizeCondition = (cond: any): any => {
  if (!cond || typeof cond !== 'object') {
    return undefined
  }

  // 组节点：递归归一子条件
  if (Array.isArray(cond.conditionList) && cond.conditionList.length > 0) {
    const conditionList = cond.conditionList.map(normalizeCondition).filter((item: any) => item !== undefined)
    if (conditionList.length === 0) {
      return undefined
    }
    return { ...cond, conditionList }
  }

  const needCount = requiredValueCount(cond.relation)
  if (needCount === 0) {
    // NULL/NOT_NULL 不依赖条件值，原样下发
    return cond
  }

  const rawValues = cond.values !== undefined ? cond.values : cond.value
  if (!Array.isArray(rawValues)) {
    return isScalarValue(rawValues) ? cond : undefined
  }

  const scalarValues = rawValues.filter(isScalarValue)
  if (scalarValues.length < needCount) {
    console.warn('[Portal] 筛选项条件值不可用，已跳过该条件:', cond)
    return undefined
  }

  return cond.values !== undefined ? { ...cond, values: scalarValues } : { ...cond, value: scalarValues }
}

// 构建查询条件
const condition = computed(() => {
  
  const conditionList: ConditionListType[] = []
  // 条件值经归一（清洗脏值 + 校验个数）后才下发，避免后端拼出残缺 SQL
  const pushCondition = (cond: any) => {
    const normalized = normalizeCondition(cond)
    if (normalized !== undefined) {
      conditionList.push(normalized)
    }
  }

  filterConfigList.value.forEach(filter => {
    const value = filterValues.value[filter.code!]
    
    // 过滤无效值：undefined / null / '' / 空数组 / 仅包含「全部」选项
    const isAllSelected = Array.isArray(value) && value.length === 1 && value[0] === '__all__'
    const isEmptyArray = Array.isArray(value) && value.length === 0
    if (value !== undefined && value !== null && value !== '' && !isEmptyArray && !isAllSelected) {
      try {
        // 解析 filter 的 condition 配置
        if (filter.condition) {
          const parsedCondition = JSON.parse(filter.condition)
          
          // 判断是否是新格式（支持按值映射）
          let conditionArray: any[] = []
          
          if (isNewConditionFormat(parsedCondition)) {
            // 新格式：通用条件=必备过滤始终拼入；选中值命中专属 condition 时再 AND 追加
            // value 可能是数组（多选）或单值
            const values = Array.isArray(value) ? value : [value]

            // 条件间关系存的是整组的关系（'0'=与 '1'=或）；老数据无此字段 ⇒ 与，下发请求逐字节不变
            // 关系为「或」且条件多于一条时包成组节点下发，拍平会被请求层的 AND 语义吞掉
            const wrapGroup = (list: any[], andOr: string | undefined) =>
              andOr === '1' && list.length > 1 ? [{ andOr: '1', conditionList: list }] : list

            // 通用兜底条件：必备条件，始终拼入（与专属条件 AND 合并）
            if (parsedCondition.default && Array.isArray(parsedCondition.default)) {
              conditionArray.push(...wrapGroup(parsedCondition.default, parsedCondition.defaultAndOr))
            }

            // 检查选中的值是否有专属 condition，命中即追加(取第一个命中)
            for (const v of values) {
              const optionCondition = parsedCondition.options?.[v]
              if (optionCondition && Array.isArray(optionCondition) && optionCondition.length > 0) {
                conditionArray.push(...wrapGroup(optionCondition, parsedCondition.optionsAndOr?.[v]))
                break
              }
            }
          } else {
            // 老格式：直接是数组 或 包含 conditionList 属性的对象
            if (Array.isArray(parsedCondition)) {
              conditionArray = parsedCondition
            } else if (parsedCondition.conditionList && Array.isArray(parsedCondition.conditionList)) {
              conditionArray = parsedCondition.conditionList
            }
          }
          
          if (conditionArray.length > 0) {
            // 替换条件值中的 $1/$2 占位符为筛选项当前选中值
            conditionArray.forEach((cond) => {
              // 注意：condition 配置中可能是 value 或 values 字段
              const valuesField = cond.values || cond.value
              const expanded = valuesField && Array.isArray(valuesField)
                ? expandConditionPlaceholders(valuesField, value)
                : null
              if (expanded !== null) {
                const newCond = { ...cond }
                // 占位符写在哪个字段（value/values）就回填哪个字段
                if (cond.values !== undefined) {
                  newCond.values = expanded
                } else {
                  newCond.value = expanded
                }
                // 多选展开后为多值时 EQUAL 需转为 IN：后端 EQUAL 只取 value[0]，会丢失其余选中值
                if (String(newCond.relation) === String(FILTER_TYPE.EQUAL) && expanded.length > 1) {
                  newCond.relation = FILTER_TYPE.IN
                }
                pushCondition(newCond)
              } else {
                pushCondition(cond)
              }
            })
          }
        }
      } catch (e) {
        console.error('解析筛选项 condition 失败:', e)
      }
    }
  })

  // 添加 URL 参数中匹配列名的额外条件
  urlExtraConditions.value.forEach(cond => pushCondition(cond))

  return conditionList
})

// 是否透视报表模式
const isPivotMode = computed(() => portalTableConfig.value?.pivotMode === '1')

/**
 * 表格常驻条件(sys_portal_table.fixed_condition): 与 sys_portal.default_condition 同构的 JSON 条件树,
 * 每次查询强制 AND 拼入、用户在筛选栏改不掉；挂在各表格配置自身，多Tab页面因此能 per-tab 生效
 */
const parseFixedCondition = (raw?: string | null): ConditionListType[] => {
  if (!raw) {
    return []
  }
  try {
    const parsed = JSON.parse(raw)
    // 兼容裸数组与 {conditionList} 两种写法(空数组=无常驻条件)
    const list = Array.isArray(parsed) ? parsed : parsed?.conditionList
    if (!Array.isArray(list) || list.length === 0) {
      return []
    }
    // '${currentYear}' 等内置变量与默认条件走同一份解析
    resolveConditionVariables(list)
    // 与筛选项条件同一道清洗: 脏值会让后端拼出残缺 SQL, 整张报表直接查询失败
    const normalized = list.map(normalizeCondition).filter((cond: any) => cond !== undefined) as ConditionListType[]
    // 条件间关系存的是整组的关系（'0'=与 '1'=或）；「或」时包成组节点下发，拍平会被请求层的 AND 语义吞掉
    // 老数据无该字段 ⇒ 与，返回值与原来逐字节一致
    return (!Array.isArray(parsed) && parsed?.andOr === '1' && normalized.length > 1)
      ? [{ andOr: '1', conditionList: normalized }]
      : normalized
  } catch (e) {
    console.error('解析表格常驻条件失败:', e)
    return []
  }
}

/** 某份表格配置的真实下发条件 = 该表格常驻条件 + 筛选栏条件 */
const withFixedCondition = (config?: PortalTableVO | null) => [
  ...parseFixedCondition(config?.fixedCondition),
  ...condition.value
]

// 单表页面: 条件挂在入口表格自身
const singleCondition = computed(() => withFixedCondition(portalTableConfig.value))

/**
 * 报表默认排序(sys_portal_table.default_sort): 读到就作为 sortList 下发查询接口
 * 空/'[]'/解析失败 统一返回 undefined, 保持不下发(此时 Portal 回退到 sys_portal 级默认排序)
 */
const parseDefaultSort = (raw?: string): Array<QuerySortType> | undefined => {
  if (!raw) {
    return undefined
  }
  try {
    const parsed = JSON.parse(raw)
    const sortList = (Array.isArray(parsed) ? parsed : []).filter((s: any) => s?.property)
    return sortList.length > 0 ? sortList : undefined
  } catch (e) {
    console.error('解析报表默认排序失败:', e)
    return undefined
  }
}
const defaultSortColumn = computed(() => parseDefaultSort(portalTableConfig.value?.defaultSort))

// 左侧筛选栏宽度(pivot 模式取表格配置 filterWidth)
const sideWidth = computed(() =>
  isPivotMode.value ? (portalTableConfig.value?.filterWidth ?? 260) : 260
)

// 浅色分支 Portal 的查询条件(DarkTable 内部同款包装)
const lightAdvanceCondition = computed(() => ({ conditionList: singleCondition.value } as ConditionListType))

// 计算 padding 样式
const paddingStyle = computed(() => {
  if (!portalTableConfig.value) return {}
  return {
    thPadding: `${portalTableConfig.value.paddingTh ?? 2}px`,
    tdPadding: `${portalTableConfig.value.paddingTd ?? 7}px`
  }
})

// 运行态隐藏列 token（sys_portal_column，按 portalName 缓存，多 Tab 各成员独立）
const hiddenCMap = ref<Record<string, Set<string>>>({})
const ensureHiddenColumns = (portalName?: string) => {
  if (!portalName || hiddenCMap.value[portalName]) {
    return
  }
  resolveMyHiddenTokens(RESOURCE_TYPE_PORTAL_COLUMN, portalName).then((set) => {
    hiddenCMap.value = { ...hiddenCMap.value, [portalName]: set }
  })
}

// 列过滤函数
const columnFilter = (column: any) => {
  // 列级权限（显示权限）：命中的隐藏列不渲染表头/单元格（数据后端已剔）
  const hid = portalTableConfig.value?.portalName ? hiddenCMap.value[portalTableConfig.value.portalName] : undefined
  if (hid && hid.has(columnToken(column.dataIndex))) {
    return false
  }
  // 如果没有配置 filterColumns，默认显示所有列
  if (!portalTableConfig.value?.filterColumns) {
    return true
  }
  
  // 获取要排除的列名列表
  const excludedColumns = portalTableConfig.value.filterColumns
    .split(',')
    .map((s: string) => s.trim())
    .filter((s: string) => s) // 过滤空字符串
  
  // 如果当前列在排除列表中，返回 false（不显示）
  if (excludedColumns.includes(column.dataIndex)) {
    return false
  }
  
  // 其他列都显示
  return true
}

// ==================== 多Tab页面(宿主 tabItems) ====================
/** tabItems JSON 项 */
interface PortalTabItem {
  /** 成员 portalTable 主键 */
  tableId: number
  /** tab 显示名 */
  label?: string
  /** 显示顺序 */
  order?: number
  /** 是否随多Sheet导出(缺省 true; 旧数据无此字段照常导出) */
  exportAble?: boolean
}

/** 渲染用 tab 项(portalName 是表格查询抓手, 提前拽出来保证类型非空) */
interface PortalTabEntry {
  key: string
  label: string
  portalName: string
  /** 是否参与多Sheet导出(parseTabItems 缺省补 true) */
  exportAble: boolean
  config: PortalTableVO
}

// 是否多Tab页面(入口记录配了 tabItems = 宿主; 筛选栏/外观均归属宿主)
const isGroupPage = ref(false)
// 各 tab 成员配置(按 tabItems 顺序)
const tabEntries = ref<PortalTabEntry[]>([])
const tabLoading = ref(false)
const activeTab = ref('')

// 配置入口跟随当前激活页签(多Tab各成员可能属不同 portalName)
const activeEntryPortalName = computed(() => {
  if (!isGroupPage.value) {
    return undefined
  }
  return tabEntries.value.find(entry => entry.key === activeTab.value)?.portalName
})
// 激活成员的 tableCode: 仅透视页直达「报表配置」用。多页签恒返回字符串(portal 页给空串,
// 防止宿主本身是透视时回落成宿主的 tableCode); 非多页签给 undefined 让 DarkTable 自行按模式回落
const activeEntryTableCode = computed(() => {
  if (!isGroupPage.value) {
    return undefined
  }
  const entry = tabEntries.value.find(item => item.key === activeTab.value)
  return entry?.config.pivotMode === '1' ? entry.config.tableCode || '' : ''
})
// 浅色分支: portal 页由 Portal 工具栏自带齿轮, 透视页没有工具栏, 用悬浮齿轮补位
const lightPivotPortalName = computed(() => {
  if (isGroupPage.value) {
    const entry = tabEntries.value.find(item => item.key === activeTab.value)
    return entry?.config.pivotMode === '1' ? entry.portalName : ''
  }
  return isPivotMode.value ? (portalTableConfig.value?.portalName || '') : ''
})
// 浅色透视页的 tableCode(直达「报表配置」)
const lightPivotTableCode = computed(() => {
  if (isGroupPage.value) {
    const entry = tabEntries.value.find(item => item.key === activeTab.value)
    return entry?.config.pivotMode === '1' ? entry.config.tableCode || '' : ''
  }
  return isPivotMode.value ? (portalTableConfig.value?.tableCode || '') : ''
})

/** 解析宿主 tabItems JSON(非法项过滤, order 缺省用原序补齐后升序) */
const parseTabItems = (raw?: string): PortalTabItem[] => {
  if (!raw) {
    return []
  }
  try {
    const parsed = JSON.parse(raw)
    if (!Array.isArray(parsed)) {
      return []
    }
    return parsed
      .map((it: any, idx: number) => ({
        tableId: Number(it?.tableId),
        label: it?.label as string | undefined,
        order: typeof it?.order === 'number' ? it.order : idx,
        exportAble: it?.exportAble !== false
      }))
      .filter((it) => Number.isFinite(it.tableId))
      .sort((a, b) => a.order - b.order)
  } catch (e) {
    console.error('解析 tabItems 失败:', e)
    return []
  }
}

// 成员组件实例(按 tab key): 导出多Sheet时逐个取「格式化全量数据+列结构」
const memberRefs = new Map<string, any>()
const setMemberRef = (key: string) => (el: any) => {
  if (el) {
    memberRefs.set(key, el)
  } else {
    memberRefs.delete(key)
  }
}

// 多Sheet导出: 逐成员取导出载荷(透视=内存数据; 普通表=内部走全量导出接口) 合成一个工作簿
const exportingAllSheets = ref(false)
// 正在后台挂载取数的成员(隐藏容器渲染), 完成后置 null
const exportingEntry = ref<PortalTabEntry | null>(null)
const exportMemberRef = ref<any>(null)
const handleExportAllSheets = async () => {
  if (!tabEntries.value.length) {
    return
  }
  exportingAllSheets.value = true
  try {
    const sheets: Array<{ dataSource: any, columns: any, rawColumns: any, sheetName: string }> = []
    for (const entry of tabEntries.value) {
      // 成员在 Tab 成员配置里关了「导出」: 不进工作簿, 也不后台挂载取数
      if (!entry.exportAble) {
        continue
      }
      let payload: any
      const mounted = memberRefs.get(entry.key)
      if (entry.key === activeTab.value && mounted?.getExportPayload) {
        // 当前激活成员: 已挂载且数据就绪, 直接取
        payload = await mounted.getExportPayload()
      } else {
        // 未激活成员: 后台挂载隐藏实例, 等数据就绪后取载荷再卸载(不进页面预载)
        exportingEntry.value = entry
        await nextTick()
        try {
          if (exportMemberRef.value?.whenReady) {
            await exportMemberRef.value.whenReady()
          }
          payload = await exportMemberRef.value?.getExportPayload()
        } finally {
          exportingEntry.value = null
          await nextTick()
        }
      }
      if (payload?.rows) {
        // 字段名对齐: 载荷叫 rows, 多Sheet导出入参契约叫 dataSource(错位曾致 dataSource=undefined 导出全空)
        sheets.push({
          dataSource: payload.rows,
          columns: payload.columns,
          rawColumns: payload.rawColumns,
          sheetName: entry.label || entry.portalName
        })
      } else {
        console.warn(`[多Sheet导出] 成员「${entry.label}」未返回有效载荷:`, payload)
      }
    }
    if (!sheets.length) {
      message.warning('没有可导出的 Tab 成员')
      return
    }
    excelExportMultiSheet(sheets, portalTableConfig.value?.portalName || '多Tab报表')
    message.success('已导出 ' + sheets.length + ' 个 Sheet')
  } catch (error: any) {
    console.error('多Sheet导出失败:', error)
    if (error?.message) message.error(error.message)
  } finally {
    exportingAllSheets.value = false
  }
}

/** 并行拉取各 tab 成员配置(单个失败/缺 portalName 跳过, 不阻塞整页) */
const loadTabEntries = async (items: PortalTabItem[]) => {
  tabLoading.value = true
  try {
    const configs: Array<PortalTableVO | null> = await Promise.all(items.map(async (it) => {
      try {
        const res = await getPortalTableById(it.tableId)
        return (res?.payload || null) as PortalTableVO | null
      } catch (e) {
        console.error(`加载 Tab 成员配置失败: tableId=${it.tableId}`, e)
        return null
      }
    }))
    tabEntries.value = items
      .map((it, i) => {
        const config = configs[i]
        // portal/pivot 都靠 portalName 拉列配置与发查询, 缺了无法渲染
        if (!config?.portalName) {
          console.error(`Tab 成员缺少 portalName, 已跳过: tableId=${it.tableId}`)
          return null
        }
        return {
          key: String(it.tableId),
          label: it.label || config.tableCode || `Tab${i + 1}`,
          portalName: config.portalName,
          exportAble: it.exportAble !== false,
          config
        }
      })
      .filter((entry): entry is PortalTabEntry => !!entry)
    activeTab.value = tabEntries.value[0]?.key || ''
    // 各 Tab 成员可能属不同 portalName，逐个拉隐藏列 token
    tabEntries.value.forEach(e => ensureHiddenColumns(e.portalName))
  } finally {
    tabLoading.value = false
  }
}

/** 多Tab页面: 每个 tab 的真实下发条件(成员常驻条件 + 筛选栏条件), 按 tab key 缓存 */
const tabCondition = computed(() => {
  const map: Record<string, ConditionListType[]> = {}
  tabEntries.value.forEach((entry) => {
    map[entry.key] = withFixedCondition(entry.config)
  })
  return map
})

/**
 * 普通表 tab 的 advanceCondition 包装(同浅色分支, 但条件取各成员自己的常驻条件)
 * 缓存成 computed 而非模板里直接调函数: 子组件按引用比较监听 advanceCondition, 每次渲染新建对象会造成无谓重查
 */
const tabAdvanceCondition = computed(() => {
  const map: Record<string, ConditionListType> = {}
  Object.entries(tabCondition.value).forEach(([key, list]) => {
    map[key] = { conditionList: list } as ConditionListType
  })
  return map
})

/** 成员各自的列排除过滤(filterColumns 按成员自身配置生效, 与宿主无关) */
const makeColumnFilter = (config: PortalTableVO) => (column: any) => {
  // 列级权限（显示权限）：该成员 portalName 命中的隐藏列不渲染
  const hid = config.portalName ? hiddenCMap.value[config.portalName] : undefined
  if (hid && hid.has(columnToken(column.dataIndex))) {
    return false
  }
  if (!config.filterColumns) {
    return true
  }
  const excludedColumns = config.filterColumns.split(',').map((s: string) => s.trim()).filter((s: string) => s)
  return !excludedColumns.includes(column.dataIndex)
}

// 监听 tableId 变化
watch(() => props.tableId, (newId) => {
  if (newId) {
    darkTableId.value = newId
    // 重置多Tab页状态, 避免残留上一页成员
    isGroupPage.value = false
    tabEntries.value = []
    loadPortalTableConfig()
  }
})

// 组件挂载时加载配置
onMounted(() => {
  loadPortalTableConfig()
})
</script>

<template>
  <!-- 深色主题: 外壳由 DarkTable 提供, 表格主体由 tableMode 切换(pivot=透视报表, portal=普通表格) -->
  <dark-table
    v-if="props.theme === 'dark' && portalTableConfig?.portalName"
    ref="tableRef"
    :table-mode="isPivotMode ? 'pivot' : 'portal'"
    :portal-table-config="portalTableConfig || undefined"
    :condition="singleCondition"
    :table-id="portalTableConfig?.portalName"
    :admin-portal-name="activeEntryPortalName"
    :admin-table-code="activeEntryTableCode"
    :column-filter="columnFilter"
    :default-sort-column="defaultSortColumn"
    :hide-export="portalTableConfig?.downloadAble === '0'"
    :width="sideWidth"
    advance
    read-only
    side-plain
    text-area-in-expanded
    @config-loaded="onConfigLoaded"
  >
    <template #side>
      <filter-items
        :filter-config-list="filterConfigList"
        :filter-values="filterValues"
        :tree-options-cache="treeOptionsCache"
        :get-select-options="getSelectOptions"
        :load-dict-options="loadDictOptions"
        :get-tree-options="getTreeOptions"
      />
    </template>
    <!-- 多Tab页面: 右侧表格区由本组件接管(DarkTable 默认二选一渲染被 table 插槽覆盖) -->
    <template
      v-if="isGroupPage"
      #table
    >
      <div class="group-tabs-wrap">
        <a-spin
          v-if="tabLoading"
          class="group-tabs-loading"
        />
        <a-tabs
          v-else
          v-model:active-key="activeTab"
          class="portal-group-tabs"
        >
          <template #rightExtra>
            <a-button
              v-if="portalTableConfig?.downloadAble !== '0'"
              class="group-export-btn"
              size="small"
              :loading="exportingAllSheets"
              @click="handleExportAllSheets"
            >
              导出
            </a-button>
          </template>
          <a-tab-pane
            v-for="entry in tabEntries"
            :key="entry.key"
            :tab="entry.label"
          >
            <pivot-table
              v-if="entry.config.pivotMode === '1'"
              ref="setMemberRef(entry.key)"
              :portal-table-config="entry.config"
              :condition="tabCondition[entry.key]"
            />
            <portal
              v-else
              :ref="setMemberRef(entry.key)"
              :action-width="0"
              :advance-condition="tabAdvanceCondition[entry.key]"
              :column-filter="makeColumnFilter(entry.config)"
              :default-sort-column="parseDefaultSort(entry.config.defaultSort)"
              :height-bias="225"
              :hide-export="entry.config.downloadAble === '0'"
              :page-size="50"
              :table-id="entry.portalName"
              advance
              hide-refresh
              hide-row-selection
              multi-header
              read-only
              text-area-in-expanded
            />
          </a-tab-pane>
        </a-tabs>
        <!-- 多Sheet导出: 未激活成员后台挂载(不显示), 数据就绪后取载荷即卸载 -->
        <div
          v-if="exportingEntry"
          class="group-export-offscreen"
          aria-hidden="true"
        >
          <pivot-table
            v-if="exportingEntry.config.pivotMode === '1'"
            ref="exportMemberRef"
            :portal-table-config="exportingEntry.config"
            :condition="tabCondition[exportingEntry.key]"
          />
          <portal
            v-else
            ref="exportMemberRef"
            :table-id="exportingEntry.portalName"
            :action-width="0"
            :advance-condition="tabAdvanceCondition[exportingEntry.key]"
            :column-filter="makeColumnFilter(exportingEntry.config)"
            :default-sort-column="parseDefaultSort(exportingEntry.config.defaultSort)"
            hide-admin-jump
            hide-export
            hide-refresh
            hide-row-selection
            multi-header
            read-only
            text-area-in-expanded
          />
        </div>
      </div>
    </template>
  </dark-table>

  <!-- 浅色主题: 原生 content-layout + Portal/pivot 表格, 不套深色外壳 -->
  <content-layout
    v-else-if="props.theme === 'light' && portalTableConfig?.portalName"
    :width="sideWidth"
  >
    <template #side>
      <filter-items
        :filter-config-list="filterConfigList"
        :filter-values="filterValues"
        :tree-options-cache="treeOptionsCache"
        :get-select-options="getSelectOptions"
        :load-dict-options="loadDictOptions"
        :get-tree-options="getTreeOptions"
        :dark="false"
      />
    </template>
    <template #content>
      <div class="light-content-wrap">
        <!-- 浅色单透视页没有 Portal 工具栏, 用右下角悬浮齿轮补位 -->
        <portal-admin-jump
          v-if="lightPivotPortalName && !isGroupPage"
          floating
          :portal-name="lightPivotPortalName"
          :table-code="lightPivotTableCode"
        />
        <!-- 多Tab页面: 同一套筛选条件驱动全部 tab(pivot 浅色 / portal 同浅色分支参数) -->
        <div
          v-if="isGroupPage"
          class="group-tabs-wrap"
        >
          <a-spin
            v-if="tabLoading"
            class="group-tabs-loading"
          />
          <a-tabs
            v-else
            v-model:active-key="activeTab"
            class="portal-group-tabs"
          >
            <template #rightExtra>
              <a-button
                v-if="portalTableConfig?.downloadAble !== '0'"
                class="group-export-btn"
                size="small"
                :loading="exportingAllSheets"
                @click="handleExportAllSheets"
              >
                导出
              </a-button>
              <portal-admin-jump
                v-if="lightPivotPortalName"
                :portal-name="lightPivotPortalName"
                :table-code="lightPivotTableCode"
              />
            </template>
            <a-tab-pane
              v-for="entry in tabEntries"
              :key="entry.key"
              :tab="entry.label"
            >
              <pivot-table
                v-if="entry.config.pivotMode === '1'"
                ref="setMemberRef(entry.key)"
                :portal-table-config="entry.config"
                :condition="tabCondition[entry.key]"
                theme="light"
              />
              <portal
                v-else
                :ref="setMemberRef(entry.key)"
                :action-width="0"
                :advance-condition="tabAdvanceCondition[entry.key]"
                :column-filter="makeColumnFilter(entry.config)"
                :default-sort-column="parseDefaultSort(entry.config.defaultSort)"
                :hide-export="entry.config.downloadAble === '0'"
                :page-size="50"
                :table-id="entry.portalName"
                advance
                hide-refresh
                hide-row-selection
                multi-header
                read-only
                text-area-in-expanded
              />
            </a-tab-pane>
          </a-tabs>
          <!-- 多Sheet导出: 未激活成员后台挂载(不显示), 数据就绪后取载荷即卸载 -->
          <div
            v-if="exportingEntry"
            class="group-export-offscreen"
            aria-hidden="true"
          >
            <pivot-table
              v-if="exportingEntry.config.pivotMode === '1'"
              ref="exportMemberRef"
              :portal-table-config="exportingEntry.config"
              :condition="tabCondition[exportingEntry.key]"
            />
            <portal
              v-else
              ref="exportMemberRef"
              :table-id="exportingEntry.portalName"
              :action-width="0"
              :advance-condition="tabAdvanceCondition[exportingEntry.key]"
              :column-filter="makeColumnFilter(exportingEntry.config)"
              :default-sort-column="parseDefaultSort(exportingEntry.config.defaultSort)"
              hide-admin-jump
              hide-export
              hide-refresh
              hide-row-selection
              multi-header
              read-only
              text-area-in-expanded
            />
          </div>
        </div>
        <pivot-table
          v-else-if="isPivotMode"
          :portal-table-config="portalTableConfig"
          :condition="singleCondition"
          theme="light"
        />
        <portal
          v-else
          ref="tableRef"
          :table-id="portalTableConfig.portalName"
          :advance-condition="lightAdvanceCondition"
          :column-filter="columnFilter"
          :default-sort-column="defaultSortColumn"
          :hide-export="portalTableConfig.downloadAble === '0'"
          :action-width="0"
          :page-size="50"
          advance
          read-only
          multi-header
          text-area-in-expanded
          hide-refresh
          hide-row-selection
          @config-loaded="onConfigLoaded"
        />
      </div>
    </template>
  </content-layout>
</template>

<style lang="less" scoped>
:deep(.ant-descriptions .ant-descriptions-row >th) {
  padding-bottom: v-bind('paddingStyle.thPadding') !important;
}

:deep(.ant-descriptions .ant-descriptions-row >td) {
  padding-bottom: v-bind('paddingStyle.tdPadding') !important;
}

// ==================== 多Tab页面(tabItems 宿主) ====================
// 页签结构/形态只在组件里写一份, 颜色全部取设计令牌:
// 深色壳(DarkTable 的 .dark-content-layout 在 dark.css 里重映射令牌)与浅色入口(tableLight 走
// design-tokens.css 的 :root 取值)各自提供色值, 同一套样式两套主题自适应。
// 带 !important 是因为 dark.css 里已有一批 ant-tabs 的下划线式硬编码覆盖(旧范式), 用更高层级压制
.light-content-wrap {
  position: relative;
  height: 100%;
  min-height: 0;
}

.group-tabs-wrap {
  height: 100%;
  overflow: hidden;
  padding: 2px 8px 0;
}

.group-tabs-loading {
  display: flex;
  align-items: center;
  justify-content: center;
  height: 100%;
}

.group-export-offscreen {
  position: absolute;
  left: -99999px;
  top: -99999px;
  width: 1400px;
  pointer-events: none;
}

.portal-group-tabs {
  height: 100%;
  display: flex;
  flex-direction: column;

  // 底部色块 + 渐变托底风格: 平铺页签 + 选中项底托渐变 + 指示条微光
  // 注意: .ant-tabs 与 .portal-group-tabs 是同一元素, :deep() 内不可重复写 .ant-tabs
  :deep(> .ant-tabs-nav) {
    margin: 0 0 0;
    background: transparent !important;
    border-bottom: 1px solid var(--border-subtle) !important;
  }

  // 保留 ::before 作为满宽底线轨道
  :deep(> .ant-tabs-nav::before) {
    display: none !important;
  }

  :deep(.ant-tabs-nav-list) {
    gap: 0;
  }

  // 未选中: 平铺文字, 无背景无边框
  :deep(.ant-tabs-nav .ant-tabs-tab) {
    margin: 0 !important;
    padding: 10px 24px !important;
    border: none !important;
    border-radius: 0 !important;
    background: transparent !important;
    color: var(--text-secondary) !important;
    font-size: 14px;
    line-height: 22px;
    transition: all 0.25s ease !important;
  }

  // antd 会把颜色直接写在 tab-btn 上, 强制继承
  :deep(.ant-tabs-nav .ant-tabs-tab .ant-tabs-tab-btn) {
    color: inherit !important;
  }

  :deep(.ant-tabs-nav .ant-tabs-tab:hover) {
    background: linear-gradient(to top, var(--accent-mid), transparent) !important;
    color: var(--text-primary) !important;
  }

  // 选中: 从底部向上的主题色渐变托底
  :deep(.ant-tabs-nav .ant-tabs-tab.ant-tabs-tab-active) {
    background: linear-gradient(to top, var(--accent-soft) 0%, var(--accent-mid) 40%, transparent 100%) !important;
    color: var(--text-primary) !important;
  }

  :deep(.ant-tabs-nav .ant-tabs-tab.ant-tabs-tab-active .ant-tabs-tab-btn) {
    color: var(--text-primary) !important;
    font-weight: 600 !important;
    text-shadow: 0 0 8px var(--accent-glow) !important;
  }

  // 指示条: 主题色渐变 + 微光
  :deep(.ant-tabs-nav .ant-tabs-ink-bar) {
    background: linear-gradient(90deg, var(--accent), var(--accent-light), var(--accent)) !important;
    height: 2px !important;
    border-radius: 2px !important;
    box-shadow: 0 0 8px var(--accent-glow), 0 0 16px var(--accent-glow) !important;
  }

  // Tab 栏右侧「多Sheet导出」: 幽灵按钮, 与页签同一视觉语言(透明底淡字细框, hover 青光渐变托底)
  // 全走主题变量, 深浅主题自动适配
  :deep(.group-export-btn) {
    height: 26px;
    padding: 0 14px;
    background: transparent !important;
    border: 1px solid var(--border-subtle) !important;
    border-radius: 3px;
    box-shadow: none !important;
    color: var(--text-secondary) !important;
    font-size: 12px;
    transition: all 0.25s ease !important;

    &:hover {
      background: linear-gradient(to top, var(--accent-mid), transparent) !important;
      border-color: var(--accent-mid) !important;
      color: var(--text-primary) !important;
    }
  }

  :deep(> .ant-tabs-content-holder) {
    flex: 1;
    overflow: auto;
  }

  :deep(.ant-tabs-content),
  :deep(.ant-tabs-tabpane) {
    height: 100%;
  }
}
</style>