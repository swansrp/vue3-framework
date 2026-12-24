<template>
  <div
    ref="root"
    :class="['root', { 'root-fit-height': props.heightBias != null }]"
    v-bind="$attrs"
  >
    <a-layout v-if="isTreeMode || isListMode || isGridMode">
      <a-layout-sider
        v-if="layoutSiderDisplay"
        :class="[isBindTabExisted ? 'portal-tree-bind-wrapper':'portal-tree-wrapper']"
        :width="isBindTabExisted ? '20%':'99%'"
      >
        <div style="margin: 10px">
          <template v-if="isTreeMode">
            <portal-tree-mode
              v-model:selected-tree-data="selectedTreeData"
              :check-strictly="props.checkStrictly"
              :config="config"
              :tree-check-able="props.treeCheckAble"
              :tree-data="treeData"
              :row-allow-select="props.rowAllowSelect"
              @update-tree="updateTree"
              @handle-tree-selected="handleTreeSelected"
              @handle-menu-context-view="handleMenuContextView"
              @handle-menu-context-add="handleMenuContextAdd"
              @handle-menu-context-modify="handleMenuContextModify"
              @handle-menu-context-copy="handleMenuContextCopy"
              @handle-menu-context-delete="handleMenuContextDelete"
              @handle-add-root-node="handleMenuContextAdd(null)"
            >
              <template #end-action>
                <portal-mode-button
                  v-if="!modeLock"
                  :config="config"
                  :is-list-mode="isListMode"
                  :is-tree-data-empty="treeData.length === 0"
                  :is-tree-mode="isTreeMode"
                  @on-display-changed="handleDisplayModeChange"
                />
              </template>
            </portal-tree-mode>
          </template>
          <portal-list-mode
            v-else-if="isListMode"
            :config="config"
            :data-source="listData"
            :pagination-change="paginationChange"
            :row-selection="hideRowSelection ? null : rowSelection"
            :single-select="singleSelect"
            :title-column="titleColumn"
            :row-allow-select="props.rowAllowSelect"
            class="list-mode-table"
            @search="onListDataSearch"
            @row-drag-end="_updateOrder"
            @handle-menu-context-view="handleMenuContextView"
            @handle-menu-context-modify="handleMenuContextModify"
            @handle-menu-context-copy="handleMenuContextCopy"
            @handle-menu-context-delete="handleMenuContextDelete"
            @add-record="addRow"
          >
            <template #display="{record}">
              <slot
                :record="record.record"
                name="list-mode-display"
              ></slot>
            </template>
            <template #end-action>
              <portal-mode-button
                v-if="!modeLock"
                :config="config"
                :is-list-mode="isListMode"
                :is-tree-data-empty="treeData.length === 0"
                :is-tree-mode="isTreeMode"
                :is-grid-mode="isGridMode"
                @on-display-changed="handleDisplayModeChange"
              />
            </template>
          </portal-list-mode>
          <portal-grid-mode
            v-else-if="isGridMode"
            :config="config"
            :data-source="listData"
            :pagination-change="paginationChange"
            :row-selection="hideRowSelection ? null : rowSelection"
            :title-column="titleColumn"
            :card-width="props.gridCardWidth"
            :row-allow-select="props.rowAllowSelect"
            class="grid-mode-table"
            @search="onListDataSearch"
            @row-drag-end="_updateOrder"
            @handle-menu-context-view="handleMenuContextView"
            @handle-menu-context-add="handleMenuContextAdd"
            @handle-menu-context-modify="handleMenuContextModify"
            @handle-menu-context-copy="handleMenuContextCopy"
            @handle-menu-context-delete="handleMenuContextDelete"
          >
            <template #display="{record}">
              <slot
                :record="record.record"
                name="grid-mode-display"
              ></slot>
            </template>
            <template #item-actions="{record, index}">
              <slot
                :record="record"
                :index="index"
                name="grid-mode-item-actions"
              ></slot>
            </template>
            <template #header-action>
              <slot name="header-action"></slot>
            </template>
            <template #end-action>
              <portal-mode-button
                v-if="!modeLock"
                :config="config"
                :is-list-mode="isListMode"
                :is-tree-data-empty="treeData.length === 0"
                :is-tree-mode="isTreeMode"
                :is-grid-mode="isGridMode"
                @on-display-changed="handleDisplayModeChange"
              />
            </template>
          </portal-grid-mode>
          <a-empty v-else />
        </div>
      </a-layout-sider>
      <a-layout-content
        v-if="isBindTabExisted"
        style="margin-left: 10px; margin-right: 10px"
      >
        <div
          v-if="isNotEmpty(selectedEntityName)"
          style="margin-top: 10px; font-size: 20px; font-weight: bold;"
        >
          <caret-right-outlined
            :rotate="layoutSiderDisplay ? 180 : 0"
            style="color: var(--accent);font-size: 15px;margin-right: 5px"
            @click="handleLayoutSiderDisplay"
          />
          <span>{{ selectedEntityName }}</span>
        </div>
        <portal-bind-tab
          :base-domain="props.baseDomain"
          :bind-tabs="bindTabs"
          :entity-name="props.tableId"
          :record="selectedRecord"
          :row-key="config.rowKey"
        />
      </a-layout-content>
    </a-layout>
    <template v-else>
      <!-- region 树形配置 -->
      <div
        v-if="config.treeMenuShow"
        class="menu-tree"
      >
        <div class="menu-category">
          {{ config.title }}
        </div>
        <!--如果treeData的length为0，说明没有数据，展示提示信息-->
        <div
          v-if="!treeData || !treeData.length"
          class="no-data"
        >
          暂无数据
        </div>
        <!--使用treeData作为a-tree的key，实现在数据更新时，正确渲染a-tree的样式-->
        <a-tree
          :key="treeData.length"
          :default-expand-all="true"
          :draggable="!config.readOnly && config.treeDragAble"
          :show-line="true"
          :tree-data="treeData"
          @drop="updateTree"
        />
      </div>
      <!-- endregion 树形配置 -->
      <!-- region 筛选面板（左侧模式）：root 直下的全高左栏，同 menu-tree 左右布局 -->
      <aside
        v-if="panelInlineLeft"
        class="portal-filter-left-col"
      >
        <portal-filter-panel
          :fields="panelFields"
          :values="panelDisplayValues"
          :expanded="true"
          position="left"
          :has-user-default="panelHasUserDefault"
          :customizable="true"
          :available-options="panelAvailableOptions"
          @value-change="onPanelValueChange"
          @search="onPanelSearch"
          @reset="onPanelReset"
          @save-default="onPanelSaveDefault"
          @reset-default="onPanelResetDefault"
          @add-field="onPanelAddField"
          @remove-field="onPanelRemoveField"
          @manage="panelManageOpen = true"
          @update:position="onPanelPositionChange"
        />
      </aside>
      <!-- endregion -->
      <!-- region 我的筛选项管理弹窗：复用配置端筛选面板编辑器（local 模式），字段+关系+默认值一体编辑 -->
      <a-modal
        v-model:open="panelManageOpen"
        title="我的筛选项"
        :width="860"
        destroy-on-close
        :footer="null"
      >
        <portal-filter-panel-pane
          v-if="panelManageOpen"
          mode="local"
          :initial-fields="panelFields.map((f) => ({ column: f.column, label: f.label, relation: f.relation, defaultValue: [...(f.defaultValue || [])] }))"
          :available-fields="panelManageAvailableFields"
          @save-local="onPanelSaveLocal"
        />
      </a-modal>
      <!-- endregion -->
      <!-- region 数据 -->
      <div
        style="width: 100%;"
      >
        <!-- region 按钮区 -->
        <portal-button-action
          :advanced-condition="advancedCondition"
          :config="config"
          :is-tree-data-empty="treeData.length === 0"
          @download="download"
          @refresh="refresh"
          @query-data="queryData"
          @show-tree-menu="showTreeMenu"
          @add-row="addRow"
          @save-all="saveAll"
          @delete-selected="deleteSelected"
          @open-upload-modal="openUploadModal"
        >
          <template #left-btns>
            <slot name="left-btns"></slot>
          </template>
          <template #right-btns>
            <slot name="right-btns"></slot>
            <!-- 筛选面板入口：左键=展开/收起；右键=切换位置（上方/左侧） -->
            <a-dropdown :trigger="['contextmenu']">
              <a-button
                v-if="panelEnabled && panelFields.length"
                :type="panelExpanded ? 'primary' : 'default'"
                style="margin-left: 6px"
                title="左键展开/收起；右键切换位置"
                @click="togglePanelExpanded"
              >
                <template #icon>
                  <FunnelPlotOutlined />
                </template>
                筛选
                <span
                  v-if="panelConditionList.length"
                  class="portal-panel-count"
                >{{ panelConditionList.length }}</span>
              </a-button>
              <template #overlay>
                <a-menu @click="onPositionMenu">
                  <a-menu-item key="top">
                    筛选条在上方
                  </a-menu-item>
                  <a-menu-item key="left">
                    筛选面板在左侧
                  </a-menu-item>
                </a-menu>
              </template>
            </a-dropdown>
          </template>
          <!-- 运行态 → 配置页快捷入口(小齿轮, 固定最右; 权限=配置页菜单可见; portalConfig 直传场景 tableId 非真实 portal 不显示) -->
          <template #right-btns-end>
            <portal-admin-jump
              v-if="!props.hideAdminJump && adminJumpPortalNameResolved && !props.portalConfig"
              :portal-name="adminJumpPortalNameResolved"
              :table-code="props.adminJumpTableCode || ''"
            />
          </template>
        </portal-button-action>
        <!-- endregion -->
        <!-- region 筛选面板（顶部模式：嵌在 button 区下方的横条；左侧模式见下方左右布局） -->
        <div
          v-if="panelInlineTop"
          class="portal-filter-panel-top-wrap"
        >
          <portal-filter-panel
            :fields="panelFields"
            :values="panelDisplayValues"
            :expanded="true"
            position="top"
            :has-user-default="panelHasUserDefault"
            :customizable="true"
            :available-options="panelAvailableOptions"
            @value-change="onPanelValueChange"
            @search="onPanelSearch"
            @reset="onPanelReset"
            @save-default="onPanelSaveDefault"
            @reset-default="onPanelResetDefault"
            @add-field="onPanelAddField"
            @remove-field="onPanelRemoveField"
            @manage="panelManageOpen = true"
            @update:position="onPanelPositionChange"
          />
        </div>
        <!-- endregion -->
        <!-- region 搜索条件标签 -->
        <portal-search-tags
          v-if="props.showSearchTags"
          :columns="columns"
          :query-condition-map="queryConditionMap"
          :query-sort-map="querySortMap"
          @remove="handleRemoveSearchTag"
          @remove-sort="handleRemoveSortTag"
          @clear-all="handleClearAllSearchTags"
        />
        <!-- endregion -->
        <!-- region 表格区 -->
        <div
          ref="portalConfigSpace"
          class="portal-table-space"
        >
          <div class="portal-table">
            <!-- region 表格 -->
            <s-table
              :key="config.key"
              class="portal-header-fixed-width"
              :columns="multiHeader ? multiHeadColumns : columns"
              :custom-row="handleCustomRow"
              :data-source="dataSource"
              :loading="config.loading"
              :pagination="false"
              :get-popup-container="popupContainer"
              :range-selection="false"
              :row-expandable="props.rowExpandable || allTextAreaColumnsNotEmpty"
              :expand-icon="customExpandIcon"
              :row-selection="hideRowSelection ? null : rowSelection"
              :row-key="config.rowKey"
              :scroll="{x: getTableWidth(), y: getTableHeight()}"
              :size="config.size"
              :style="{width: autoWidth ? undefined : tableWidth + 'px'}"
              :table-id="config.tableId"
              auto-header-height
              bordered
              column-drag
              deep-watch-columns
              deep-watch-data-source
              show-sorter-tooltip
              sticky
              stripe
              summary-fixed
              @change="handleTableChange"
              @expand="handleExpand"
              @column-drag-end="handleColumnDragEnd"
              @row-drag-end="() => isNotEmpty(rowDragEnd) ? rowDragEnd!(dataSource, config.currentPage, config.pageSize) : handleRowDragEnd()"
            >
              <!-- region 表头样式 -->
              <template #headerCell="{title, column}">
                <slot
                  :column="column"
                  :name="'headerCell_' + column.dataIndex"
                  :title="title"
                >
                  <div
                    v-if="title?.indexOf('\n') !== -1"
                    :style="column.editable === 'cellEditorSlot' ? { borderBottom: '1px ridge'} : { borderBottom: '0px ridge'}"
                    class="table-title-cell"
                  >
                    <div
                      v-for="(item, index) in title?.split('\n')"
                      :key="index"
                    >
                      {{ item }}
                    </div>
                  </div>
                  <div
                    v-else-if="title?.indexOf('\\n') !== -1"
                    :style="column.editable === 'cellEditorSlot' ? { borderBottom: '1px ridge'} : { borderBottom: '0px ridge'}"
                    class="table-title-cell"
                  >
                    <div
                      v-for="(item, index) in title?.split('\\n')"
                      :key="index"
                    >
                      {{ item }}
                    </div>
                  </div>
                  <span v-else-if="column.dataIndex === 'index'">{{ title }}</span>
                  <span
                    v-else
                    :style="column.editable === 'cellEditorSlot' ? { borderBottom: '1px ridge'} : { borderBottom: '0px ridge'}"
                    class="table-title-cell"
                  >{{ title }}</span>
                </slot>
              </template>
              <!-- endregion -->
              <!-- region 单元格样式-->
              <template #bodyCell="{ column, record, index }">
                <slot
                  :column="column"
                  :index="index"
                  :name="'bodyCell_' + column.dataIndex"
                  :record="record"
                >
                  <portal-body-cell
                    v-if="isNotEmpty($slots.action) || isNotEmpty($slots.index) || !config.readOnly"
                    :key="modifyCellMap.get(index + column.dataIndex)?.current"
                    :column="column"
                    :config="config"
                    :display-index="isEmpty($slots.index)"
                    :display-map="modifyCellMap"
                    :index="index"
                    :is-cell-update="isCellUpdate"
                    :record="record"
                  >
                    <template #action="{}">
                      <slot
                        :column="column"
                        :columns="columns"
                        :parsed-record="parsedDataSource[index]"
                        :portal-config="config"
                        :record="record"
                        name="action"
                      ></slot>
                    </template>
                    <template #index="{}">
                      <slot
                        :column="column"
                        :columns="columns"
                        :parsed-record="parsedDataSource[index]"
                        :portal-config="config"
                        :record="record"
                        name="index"
                      ></slot>
                    </template>
                  </portal-body-cell>
                  <template v-else>
                    <template v-if="column.fieldType === FIELD_TYPE.IMAGE">
                      <multimedia
                        v-model="record[column.dataIndex]"
                        :height="column.referenceDict?.split(',')[1] || 120"
                        :type="column.fieldType"
                        :width="column.referenceDict?.split(',')[0] || 120"
                        use-original-file-name
                      />
                    </template>
                    <template
                      v-else-if="column.fieldType === FIELD_TYPE.AUDIO || column.fieldType === FIELD_TYPE.VIDEO ||
                        column.fieldType === FIELD_TYPE.FILE"
                    >
                      <multimedia
                        v-model="record[column.dataIndex]"
                        :height="35"
                        :type="column.fieldType"
                        :width="80"
                      />
                    </template>
                    <span
                      v-else
                      :style="column.tooltip ? {display: 'block',
                                                textAlign: column.contentAlign || 'left',
                                                textOverflow: 'ellipsis',
                                                whiteSpace: 'nowrap',
                                                overflow: 'hidden',
                                                height: '100%'} :
                        {display: 'block', textAlign: column.contentAlign || 'center'}"
                    >
                      {{ parsedDataSource[index] && parsedDataSource[index][column.dataIndex] }}
                    </span>
                  </template>
                </slot>
              </template>
              <!-- endregion -->
              <!-- region 总结栏样式 -->
              <template #summary>
                <portal-summary
                  :columns="columns"
                  :config="config"
                  :data-summary="dataSummary"
                  :hide-row-selection="hideRowSelection"
                  :is-expanded="isNotEmpty($slots.expandedRowRender) || props.textAreaInExpanded"
                  :label-data-index="summaryLabelColumn"
                >
                  <!-- 汇总单元格插槽透传(同 bodyCell_ 范式, 按列 dataIndex 命名) -->
                  <template
                    v-for="col in summaryForwardColumns"
                    :key="col.dataIndex"
                    #[`summaryCell_${col.dataIndex}`]="slotProps"
                  >
                    <slot
                      :column="(slotProps as any)?.column"
                      :value="(slotProps as any)?.value"
                      :name="'summaryCell_' + col.dataIndex"
                    ></slot>
                  </template>
                </portal-summary>
              </template>
              <!-- endregion -->
              <!-- region 提示样式 -->
              <template #tooltipTitle="{ value }">
                {{ value }}
              </template>
              <!-- endregion -->
              <!-- region 右键菜单样式 -->
              <template #contextmenuPopup="args">
                <slot
                  :args="args"
                  :name="'contextmenuPopup_' + args?.column?.dataIndex"
                >
                  <portal-context-menu-popup
                    :args="args"
                    :association="isBindTabExisted"
                    :config="config"
                    :is-cell-update="isCellUpdate"
                    :is-row-update="isRowUpdate"
                    :row-allow-delete="_rowAllowDelete"
                    :row-allow-edit="_rowAllowEdit"
                    @association="associationRow"
                    @copy-row="copyRow"
                    @reset-cell="resetCell"
                    @save-cell="saveCell"
                    @save-row="saveRow"
                    @detail-row="detailRow"
                    @edit-row="editRow"
                    @delete-row="deleteRow"
                    @hide="args?.hidePopup?.()"
                  />
                </slot>
              </template>
              <!-- endregion -->
              <!-- region 下拉搜索样式（列已挂自定义筛选下拉时，触发器就是放大镜，菜单里不再叠一个同功能的漏斗） -->
              <!-- 表头降噪：壳 span（普通元素，class 必落 DOM）默认透明，hover 表头才显现；生效筛选常驻蓝色并带值个数角标（见非 scoped 段 .portal-header-ctl） -->
              <template #menuIcon="{ column, filtered }">
                <span
                  v-if="column.dataIndex === 'index'"
                  class="portal-header-ctl"
                  :class="filtered && 'filter-active'"
                >
                  <bars-outlined />
                </span>
                <span
                  v-else-if="column.filterAble && !column.customFilterDropdown"
                  class="portal-header-ctl"
                  :class="filtered && 'filter-active'"
                  :data-cnt="getFilterCount(column.dataIndex) || undefined"
                >
                  <filter-outlined />
                </span>
              </template>
              <template
                #menuPopup="{ column }"
              >
                <!-- region 列显示选择 -->
                <div v-if="column.dataIndex === 'index'">
                  <div class="menu-popup-container">
                    <ul class="menu-popup">
                      <li
                        class="menu-popup-item"
                        style="border-bottom: 1px solid #f0f0f0"
                      >
                        <a-checkbox
                          v-model:checked="checkedAll"
                          :indeterminate="indeterminate"
                          style="margin: 2px;"
                        >
                          全选 / 取消选择
                        </a-checkbox>
                        <a-tooltip
                          placement="right"
                          title="恢复默认"
                        >
                          <a-button
                            size="small"
                            type="ghost"
                            @click="handleColumnReset"
                          >
                            <RedoOutlined />
                          </a-button>
                        </a-tooltip>
                      </li>
                      <template
                        v-for="col in columnArray"
                        :key="col.key"
                      >
                        <li class="menu-popup-item">
                          <a-checkbox
                            v-model:checked="col.checked"
                            :disabled="!!col.disabled"
                            style="width: 100%"
                            @change="handleColumnChecked"
                          >
                            {{ col.title }}
                          </a-checkbox>
                        </li>
                      </template>
                    </ul>
                  </div>
                </div>
                <!-- endregion -->
              </template>
              <!-- endregion -->
              <!-- region 列搜索 -->
              <!-- 列搜索放大镜：同表头降噪，壳 span 承载 class（见 .portal-header-ctl），筛选生效常驻 -->
              <template #customFilterIcon="{ filtered }">
                <span
                  class="portal-header-ctl"
                  :class="filtered && 'filter-active'"
                >
                  <search-outlined :style="{ fontSize: '15px', color: filtered ? '#108ee9' : undefined }" />
                </span>
              </template>
              <template
                #customFilterDropdown="{ setSelectedKeys, selectedKeys, confirm, clearFilters, column }"
              >
                <slot
                  :clear-filters="clearFilters"
                  :column="column"
                  :name="'customFilterDropdown_' + column.dataIndex"
                  :selected-keys="selectedKeys"
                  :set-selected-keys="setSelectedKeys"
                  :confirm="confirm"
                >
                  <portal-column-condition
                    ref="filterDropdownRef"
                    :clear-filters="clearFilters"
                    :clear-filter-columns="clearFilterColumns"
                    :column="column"
                    :confirm="confirm"
                    :selected-keys-ref="selectedKeys"
                    :set-selected-keys="setSelectedKeys"
                    @handle-search-condition-changed="handleSearchConditionChanged"
                  />
                </slot>
              </template>
              <!-- endregion -->
              <!-- region 拖拽显示样式 -->
              <template #rowDragGhost="{ record, icon, preTargetInfo, nextTargetInfo }">
                <component :is="icon" />
                <span style="color: gray">
                  dragging from {{ record[config.nameKey] }} to
                  {{ preTargetInfo?.record[config.nameKey] || nextTargetInfo?.record[config.nameKey] }}
                </span>
              </template>
              <!-- endregion -->
              <!-- region 单元格编辑样式 -->
              <template
                #cellEditor="{ column, modelValue, save, closeEditor, editorRef, getPopupContainer, record, recordIndexs }"
              >
                <slot
                  :close-editor="closeEditor"
                  :column="column"
                  :editor-ref="editorRef"
                  :get-popup-container="getPopupContainer"
                  :model-value="modelValue"
                  :name="'cellEditor_' + column.dataIndex"
                  :record="record"
                  :save="save"
                  :record-indexs="recordIndexs"
                >
                  <portal-cell-editor
                    :close-editor="closeEditor"
                    :column="column"
                    :config="config"
                    :editor-ref="editorRef"
                    :get-popup-container="getPopupContainer"
                    :model-value="modelValue"
                    :record="record"
                    :record-indexs="recordIndexs"
                    :row-allow-edit="rowAllowEdit"
                    :save="save"
                    @cell-update="cellUpdate"
                  />
                </slot>
              </template>
              <template
                v-if="isNotEmpty($slots.expandedRowRender) || props.textAreaInExpanded"
                #expandedRowRender="{record, index}"
              >
                <slot
                  v-if="isNotEmpty($slots.expandedRowRender)"
                  :parse-record="parsedDataSource[index]"
                  :record="record"
                  name="expandedRowRender"
                ></slot>
                <portal-text-area-expanded
                  v-else-if="props.textAreaInExpanded"
                  :columns="textAreaColumns"
                  :record="record"
                />
              </template>
              <template #footer>
                <div class="pagination">
                  <a-button
                    v-if="_statisticButton"
                    type="text"
                    @click="statisticShow = true"
                  >
                    <template #icon>
                      <PieChartOutlined />
                    </template>
                  </a-button>
                  <div>
                    <slot name="footer-action"></slot>
                  </div>
                  <div style="display: flex">
                    <a-pagination
                      v-if="config.total > config.pageSize || !hidePagination"
                      v-model:current="config.currentPage"
                      v-model:page-size="config.pageSize"
                      :page-size-options="['10','20','30','50','100','200', '500', '1000']"
                      :show-total="total => `共 ${total} 项`"
                      :size="config.size === 'middle' ? 'default' : config.size"
                      :total="config.total"
                      show-less-items
                      show-quick-jumper
                      :show-size-changer="!hideSizeChange"
                      @change="paginationChange"
                    >
                      <template #itemRender="{ type, originalElement }">
                        <a v-if="type === 'prev'">&lt;</a>
                        <a v-else-if="type === 'next'">&gt;</a>
                        <component
                          :is="originalElement"
                          v-else
                        />
                      </template>
                      <template #buildOptionText="prop">
                        <span
                          v-if="+prop.value <= 500"
                          style="width: 60px; display: inline-block"
                        >
                          {{ prop.value }}条/页
                        </span>
                        <span
                          v-else
                          style="width: 60px; display: inline-block"
                        >全部</span>
                      </template>
                    </a-pagination>
                    <portal-mode-button
                      v-if="!modeLock"
                      :config="config"
                      :is-list-mode="isListMode"
                      :is-tree-data-empty="treeData.length === 0"
                      :is-tree-mode="isTreeMode"
                      :is-grid-mode="isGridMode"
                      @on-display-changed="handleDisplayModeChange"
                    />
                  </div>
                </div>
              </template>
              <!-- endregion -->
            </s-table>
            <!-- endregion -->
          </div>
        </div>
        <!-- endregion -->
      </div>
      <!-- endregion 数据 -->
    </template>
    <!-- region 详情框 -->
    <slot
      v-if="config.modal.type === 'view'"
      :data-source="dataSource"
      :modal="config.modal"
      :modify-cell-map="modifyCellMap"
      name="view"
    >
      <portal-view-modal
        :column-display-map="columnDisplayMap"
        :config="config"
        :data-source="dataSource"
        :modify-cell-map="modifyCellMap"
        @cancel="handleModalCancel"
        @close="handleModalClose"
        @confirm="handleModalConfirm"
      />
    </slot>
    <slot
      v-else-if="config.modal.type === 'association'"
      :bind-tabs="bindTabs"
      :modal="config.modal"
      name="association"
    >
      <portal-association-modal
        :bind-tabs="bindTabs"
        :config="config"
        @cancel="handleModalCancel"
        @close="handleModalClose"
        @confirm="handleModalConfirm"
      />
    </slot>
    <slot
      v-else-if="config.modal.type === 'modify'"
      :column-display-map="columnDisplayMap"
      :modal="config.modal"
      name="modify"
    >
      <portal-edit-modal
        v-model:config="config"
        :column-display-map="columnDisplayMap"
        @cancel="handleModalCancel"
        @close="handleModalClose"
        @confirm="handleModalConfirm"
      >
        <template
          v-if="$slots.modifyForm"
          #form="slotProps"
        >
          <slot
            :data="slotProps.data"
            :modal="slotProps.modal"
            name="modifyForm"
          >
          </slot>
        </template>
      </portal-edit-modal>
    </slot>
    <slot
      v-else-if="config.modal.type === 'add'"
      :column-display-map="columnDisplayMap"
      :modal="config.modal"
      name="add"
    >
      <portal-edit-modal
        v-model:config="config"
        :column-display-map="columnDisplayMap"
        @cancel="handleModalCancel"
        @close="handleModalClose"
        @confirm="handleModalConfirm"
      >
        <template
          v-if="$slots.addForm"
          #form="slotProps"
        >
          <slot
            :data="slotProps.data"
            :modal="slotProps.modal"
            name="addForm"
          >
          </slot>
        </template>
      </portal-edit-modal>
    </slot>
    <portal-upload
      ref="portalUploadModal"
      @upload="uploadAdd"
      @after-close="queryData"
      @template-export="templateExport"
      @upload-progress="uploadAddProgress"
    />
    <dashboard-modal
      v-model:show="statisticShow"
      :config="config"
    />
    <!-- endregion -->
  </div>
</template>
<script lang="ts" setup>
import {
  BarsOutlined,
  CaretRightOutlined,
  ExclamationCircleOutlined,
  FilterOutlined,
  FunnelPlotOutlined,
  PieChartOutlined,
  RedoOutlined,
  SearchOutlined
} from '@ant-design/icons-vue'
import Table from '@surely-vue/table'
import { message, Modal } from 'ant-design-vue'
import { AntTreeNodeDropEvent } from 'ant-design-vue/es/tree'
import { DefaultRecordType } from 'ant-design-vue/es/vc-table/interface'
import { DataNode } from 'ant-design-vue/es/vc-tree/interface'
import * as _ from 'lodash'
import { createVNode, h, nextTick, Ref, useSlots, watch } from 'vue'

import { name } from '@/../package.json'
import {
  addEntity,
  advancedQuery,
  advancedSelect,
  advancedSummary,
  deleteEntity,
  deleteEntityList,
  exportTemplate,
  generalQuery,
  generalSelect,
  generalSummary,
  getById,
  getTreeData,
  importAdd,
  importAddProgress,
  updateEntity,
  updateEntityList,
  updateEntityListSelective,
  updateEntitySelective,
  updateOrder,
  updateTreePid
} from '@/framework/apis/portal'
import { getPortalConfig } from '@/framework/apis/portal/config'
import { ConditionListType } from '@/framework/components/common/AdvancedSearch/ConditionList/type'
import { getRelation } from '@/framework/components/common/AdvancedSearch/funs'
import { ConditionType } from '@/framework/components/common/AdvancedSearch/type'
import { PortalBindType } from '@/framework/components/common/Portal/bind/type'
import {
  actionColumn,
  AUTO_UUID_ROW_KEY,
  defaultColumn,
  getDefaultFilterType,
  indexColumn
} from '@/framework/components/common/Portal/constant'
import DashboardModal from '@/framework/components/common/Portal/dashboard/dashboardModal.vue'
import { db } from '@/framework/components/common/Portal/db'
import PortalAssociationModal from '@/framework/components/common/Portal/modal/PortalAssociationModal.vue'
import PortalGridMode from '@/framework/components/common/Portal/mode/PortalGridMode.vue'
import PortalFilterPanel from '@/framework/components/common/Portal/PortalFilterPanel.vue'
import PortalFilterPanelPane from '@/framework/components/common/Portal/PortalFilterPanelPane.vue'
import PortalSearchTags from '@/framework/components/common/Portal/table/PortalSearchTags.vue'
import PortalTextAreaExpanded from '@/framework/components/common/Portal/table/PortalTextAreaExpanded.vue'
import {
  ColumnType,
  FIELD_TYPE,
  FILTER_TYPE,
  ModalType,
  ModifyCellType,
  QuerySortType,
  QueryType,
  TableConfigType,
  UpdateOrderType
} from '@/framework/components/common/Portal/type'
import { buildSummaryExportRow, headerColumnWidth, parse } from '@/framework/components/common/Portal/utils'
import PortalAdminJump from '@/framework/components/common/PortalAdminJump/index.vue'
import { getDroppedData } from '@/framework/hooks/antTreeDropSort'
import bus, { PORTAL_RESIZE } from '@/framework/mitt'
import { dictStore, useTreeStore } from '@/framework/store/common'
import { useUserStore } from '@/framework/store/user'
import {
  doFunctions,
  getAllParentNodes,
  getBrotherNodes,
  isEmpty,
  isNotEmpty,
  localStorageMethods,
  log,
  monthRangeToDatetime,
  resolveDynamicVariable,
  // 递归解析条件内置时间变量的工具已提升至 utils/common(透视 pivot.vue 共用), 别名保持原调用点不变
  resolveConditionVariables as resolve,
  updateTableSize,
  uuid
} from '@/framework/utils/common'
import { AUTO } from '@/framework/utils/constant'
import { excelExport } from '@/framework/utils/excel'

const __ = getInstance()
let initFinished = false
/**
 * @param tableId 表格ID
 * @param multiHeader 是否多重表头
 * @param data 显示数据
 * @param readOnly 不能编辑
 * @param currentPage 当前页码
 * @param pageSize 每页显示条数
 * @param autoWidth 自动宽度
 * @param autoHeight 自动高度
 * @param actionWidth 操作栏宽度
 * @param indexWidth 序号栏宽度
 * @param indexTitle 序号栏标题
 * @param advance 是否支持高级查询(后端已升级 现在均支持)
 * @param advanceButton 是否显示高级查询按钮
 * @param statisticButton 是否显示统计按钮
 * @param selectColumnCondition 动态字段条件
 * @param selectColumnList 指定返回的列列表
 * @param distinct 是否去重查询
 * @param advanceCondition 默认查询参数
 * @param defaultSortColumn 默认排序字段
 * @param singleSelect 是否单选
 * @param hideRefresh 隐藏刷新按钮
 * @param hideRowSelection 是否行能选择
 * @param hideAdd 隐藏添加按钮
 * @param hideEdit 隐藏修改按钮
 * @param hideDelete 隐藏删除按钮
 * @param hideDetail 隐藏右键查看详情
 * @param strictUpdate 行内保存(单元格/整行/全部)是否用 strict 模式更新(可写入 null, 默认 false 保持 selective)
 * @param hideImport 隐藏导入按钮
 * @param hideExport 隐藏下载按钮
 * @param hideAssociation 隐藏关联信息
 * @param hidePagination 隐藏分页信息
 * @param hideSizeChange 是否显示每页显示条数切换
 * @param rowAllowEdit 该行右键是否能够编辑
 * @param rowAllowDelete 该行右键是否能够删除
 * @param rowSelectProps 行选择属性配置函数
 * @param query 查询函数
 * @param showTree 默认显示树形结构
 * @param treeMode 是否以树形结构展示
 * @param listMode 是否以列表形式展示
 * @param gridMode 是否以网格形式展示
 * @param modeLock 是否锁定模式
 * @param bindTabs 显示需要绑定的数据标签
 * @param treeCheckAble 绑定操作树是否有可选框
 * @param selectedTreeData 树形结构展示当前选择项
 * @param checkStrictly 树形结构选择是否完全受控
 * @param bindDefaultValue 1:N entity字段名称-字段属性
 * @param textAreaInExpanded 长文本自动在展开区域显示
 * @param rowExpandable 每行是否展示展开按钮
 * @param rowDragEnd 行拖拽结束
 * @param columnFilter 列过滤方法
 * @param columnDisplayCustom 列显示自定义方法
 * @param downloadFileName 下载文件命名方法
 * @param showLoading 查询时是否显示加载中
 * @param gridCardWidth grid模式卡片宽度
 * @param showSearchTags 是否显示搜索条件标签
 * @param computedColumns 单元格公式
 * @param portalConfig 外部直传的 Portal 配置（smart-query plan 推导等，传了则跳过按 tableId 拉取 sys_portal_table）
 */
const props = withDefaults(defineProps<{
    baseDomain?: string,
    tableId: string,
    multiHeader?: boolean,
    data?: Array<any>,
    readOnly?: boolean,
    currentPage?: number,
    pageSize?: number
    autoWidth?: boolean,
    autoHeight?: boolean,
    /** 表格高度扣减偏置（root.offsetHeight − bias = 表格高）：默认 225 为整页头部/分页预留；
        表格被嵌进弹窗/抽屉等无头部场景时传小值（如 40=按钮行），否则表格被压矮 */
    heightBias?: number,
    actionWidth?: number | string,
    indexWidth?: number,
    indexTitle?: string,
    advance?: boolean,
    advanceButton?: boolean,
    statisticButton?: boolean,
    selectColumnList?: string[]
    distinct?: string,
    selectColumnCondition?: Map<string, string>,
    advanceCondition?: ConditionListType,
    defaultSortColumn?: Array<QuerySortType>,
    singleSelect?: boolean,
    hideRefresh?: boolean,
    hideRowSelection?: boolean,
    hideAdd?: boolean,
    hideEdit?: boolean,
    hideDelete?: boolean,
    hideDetail?: boolean,
    strictUpdate?: boolean,
    hideImport?: boolean,
    hideExport?: boolean,
    hideAssociation?: boolean,
    hidePagination?: boolean,
    hideSizeChange?: boolean,
    rowAllowEdit?: (record: any) => boolean,
    rowAllowDelete?: (record: any) => boolean,
    rowSelectProps?: (record: any) => any
    query?: (url: string, query: QueryType) => Promise<any>,
    showTree?: boolean,
    treeMode?: boolean,
    listMode?: boolean,
    gridMode?: boolean,
    modeLock?: boolean,
    bindTabs?: Array<PortalBindType>,
    treeCheckAble?: boolean,
    selectedTreeData?: Array<any>,
    checkStrictly?: boolean
    bindDefaultValue?: any
    textAreaInExpanded?: boolean,
    rowExpandable?: (record: DefaultRecordType) => boolean
    rowDragEnd?: (data: Array<any>, currentPage: number, pageSize: number) => void
    columnFilter?: (column: ColumnType) => boolean
    columnDisplayCustom?: any
    downloadFileName?: (config: TableConfigType) => string
    showLoading?: boolean
    gridCardWidth?: number
    /** 覆盖新增/编辑弹框宽度(如 '560px'); 不传则沿用后端 sys_portal 配置(默认可能 100% 全宽) */
    modalWidth?: string
    rowAllowSelect?: (record: any) => boolean
    showSearchTags?: boolean
    computedColumns?: Record<string, (row: any) => any>
        /** 查询结果进入组件前的本地转换钩子(注入计算字段/本地排序/本地过滤等, 服务端无法表达的处理) */
        dataTransformer?: (list: Array<any>) => Array<any>
    /** 外部动态列(透视报表等, 与 data 数据模式配合使用, 优先于 sys_portal_column 配置) */
    customColumns?: Array<ColumnType>
    /** 前端提供的汇总行数据(数据模式下使用) */
    summaryData?: { [key: string]: any }
    /** 汇总行显隐覆盖: true=强制显示 false=强制隐藏 undefined=不覆盖(按 sys_portal.summary 与 summaryData 判定) */
    summaryVisible?: boolean
    /** 汇总行「总计」标签落点列的 dataIndex(默认首个数据列); 透视竖排布局指到透视值名目列 */
    summaryLabelColumn?: string
    /** 自定义行主键字段(默认取 Portal 配置的 idColumn) */
    rowKeyField?: string
    /** 外部直传的 Portal 配置(smart-query plan 推导等): 跳过按 tableId 拉取 sys_portal_table */
    portalConfig?: any
    /** 筛选面板显隐覆盖(配置 enabled 之上): true/false 强制, 不传按配置 */
    showFilterPanel?: boolean
    /** 筛选面板位置覆盖: 'top' | 'left'; 用户本地偏好优先级更高 */
    filterPanelPosition?: 'top' | 'left'
    /** 筛选面板展开态覆盖: 用户本地偏好优先级更高 */
    filterPanelExpanded?: boolean
    /** s-table 弹层容器（表头筛选等用）：弹窗/缩放容器内需传 body 级固定层，否则弹层被裁/错位 */
    popupContainer?: Function
    /** 隐藏「配置」快捷入口(运行态→配置页): 外壳已提供入口/配置预览/钻取抽屉等内嵌场景使用 */
    hideAdminJump?: boolean
    /** 配置直达齿轮的 portalName 覆盖(深色外壳多页签/透视场景) */
    adminJumpPortalName?: string
    /** 配置直达齿轮的 tableCode 覆盖(透视页直达「报表配置」) */
    adminJumpTableCode?: string
  }>(),
  {
    baseDomain: '/' + name,
    data: undefined,
    readOnly: false,
    currentPage: 1,
    pageSize: 10,
    autoWidth: false,
    autoHeight: false,
    heightBias: undefined,
    actionWidth: 150,
    indexWidth: 80,
    indexTitle: '',
    advance: true,
    advanceButton: false,
    statisticButton: false,
    selectColumnCondition: undefined,
    selectColumnList: undefined,
    distinct: undefined,
    advanceCondition: undefined,
    defaultSortColumn: undefined,
    singleSelect: false,
    hideRefresh: false,
    hideRowSelection: false,
    hideAdd: false,
    hideEdit: false,
    hideDelete: false,
    hideDetail: false,
    strictUpdate: false,
    hideImport: false,
    hideExport: false,
    hideAssociation: false,
    hidePagination: false,
    hideSizeChange: false,
    rowAllowEdit: () => true,
    rowAllowDelete: () => true,
    rowSelectProps: undefined,
    query: undefined,
    showTree: false,
    treeMode: false,
    listMode: false,
    gridMode: false,
    modeLock: true,
    bindTabs: undefined,
    treeCheckAble: false,
    selectedTreeData: undefined,
    checkStrictly: false,
    bindDefaultValue: undefined,
    textAreaInExpanded: false,
    rowExpandable: undefined,
    rowDragEnd: undefined,
    columnFilter: (column: ColumnType) => column.checked,
    columnDisplayCustom: new Map<string, string>(),
    downloadFileName: (config: TableConfigType) => config.title,
    showLoading: false,
    gridCardWidth: 350,
    modalWidth: undefined,
    rowAllowSelect: undefined,
    showSearchTags: false,
    computedColumns: undefined,
    customColumns: undefined,
    summaryData: undefined,
    summaryVisible: undefined,
    rowKeyField: undefined,
    portalConfig: undefined,
    // 🔴 布尔 prop 不传时 Vue 会置 false（布尔 casting），必须显式默认 undefined，
    // 否则「未传即用配置」的三态覆盖逻辑会永远拿到 false 而忽略后端配置
    showFilterPanel: undefined as unknown as boolean,
    filterPanelExpanded: undefined as unknown as boolean,
    hideAdminJump: false,
    adminJumpPortalName: undefined,
    adminJumpTableCode: undefined
  })
const emit = defineEmits<{
  (e: 'configLoaded', config: any, columnArray: any, columns: any, bindTabs: any): void
  (e: 'update:selectedTreeData', selectedTreeData: Array<any>): void
  (e: 'selectedData', selectedData: Array<any>): void
  (e: 'expand', expanded: boolean, record: any): void
  (e: 'dataChanged'): void
}>()
/** 配置直达齿轮目标: 外壳可显式覆盖(多Tab当前页/透视表), 缺省用本表 tableId */
const adminJumpPortalNameResolved = computed(() => props.adminJumpPortalName || props.tableId)
const slots = useSlots()
const {
  data, columnFilter, downloadFileName, rowSelectProps, hideAssociation, hideRowSelection,
  columnDisplayCustom, showLoading, hideImport, hideExport,
  hideAdd, hideEdit, hideDelete, hideDetail, hideRefresh, hideSizeChange, strictUpdate
} = toRefs(props)
const isBindTabExisted = computed(() => {
  return !hideAssociation.value && bindTabs.value && bindTabs.value.length > 0
})
const bindTabs: Ref<Array<PortalBindType>> = ref(props.bindTabs || [] as Array<PortalBindType>)
const isTreeMode: Ref<boolean> = ref(props.treeMode)
const isListMode: Ref<boolean> = ref(props.listMode)
const isGridMode: Ref<boolean> = ref(props.gridMode)
const statisticShow: Ref<boolean> = ref(false)
const layoutSiderDisplay = ref(true)
const $attrs = useAttrs()
const dict = dictStore()
const treeDict = useTreeStore()
// region 调整表格大小
const root: Ref = ref()
let tableWidth: Ref<number> = ref(0)
let tableHeight: Ref<number> = ref(0)
const getTableWidth = () => {
  if (tableWidth.value == undefined) return AUTO
  return tableWidth.value - 20
}
const getTableHeight = () => {
  if (tableHeight.value == undefined) return AUTO
  // 显式传 heightBias＝几何实测模式：表体按容器实高收敛，矮窗口下也要放得下（否则分页器被裁）；
  // 固定扣减模式仍保 350 下限，避免 root 高度未知时表体塌成一条
  const floor = props.heightBias != null ? 120 : 350
  return tableHeight.value < floor ? floor : tableHeight.value
}
const updateTableWidthAndHeight = () => {
  console.debug('updateTableWidthAndHeight')
  updateTableSize(root, tableWidth, 10 + (config.treeMenuShow ? 230 : 0), tableHeight, props.heightBias ?? 225)
  // 显式传 heightBias 的弹窗场景: 固定扣减盖不住「按钮行 + 双份 70px 预留 + 表头行数」的动态高度, 底部被裁。
  // 改为按几何实测: 表卡顶边到 root 底边的可见区间减去表头/分页器, heightBias 仅作首帧兜底
  if (props.heightBias != null) {
    const fit = fitTableHeightToRoot()
    if (fit != null) {
      tableHeight.value = fit
    }
  }
}
const fitTableHeightToRoot = (): number | null => {
  const rootEl = root.value as HTMLElement | null
  const card = rootEl?.querySelector('.portal-table') as HTMLElement | null
  const header = rootEl?.querySelector('.surely-table-header') as HTMLElement | null
  if (!rootEl || !card || !header || header.closest('.portal-table') !== card) return null
  const rootRect = rootEl.getBoundingClientRect()
  const cardRect = card.getBoundingClientRect()
  // scroll.y 只管表体: 可用区间 = 表卡顶到 root 底, 再扣表头与分页器(无论嵌在表卡内还是排在表卡下方)。
  // 只以 root 底为界, 不用表卡自身底边(表卡高度随内容, 用它会导致每轮重测自我收缩)
  let visible = rootRect.bottom - cardRect.top - header.offsetHeight - 14
  // 表体下方还有合计行带与横向滚动条, 同样占表卡高度
  card.querySelectorAll<HTMLElement>('.surely-table-summary-container, .surely-table-horizontal-scroll').forEach(el => {
    visible -= el.offsetHeight
  })
  rootEl.querySelectorAll<HTMLElement>('.pagination').forEach(el => {
    const r = el.getBoundingClientRect()
    visible -= el.offsetHeight + (r.top >= cardRect.bottom ? 8 : 0)
  })
  return visible > 0 ? visible : null
}
const _updateTableSize = _.debounce(updateTableWidthAndHeight, 200)
const _statisticButton = ref(false)
//endregion


//region 表格显示配置
/**
 * 整体配置
 */
const config: TableConfigType = reactive({
  baseDomain: props.baseDomain,
  tableId: props.tableId,
  url: '',
  key: 1,
  title: '',
  size: 'default',
  rowKey: 'id',
  nameKey: 'name',
  parentKey: '',
  getPopupContainer: () => {
  },
  loading: true,
  currentPage: props.currentPage,
  pageSize: props.pageSize,
  total: props.data ? props.data.length : 0,
  modal: {
    show: false,
    type: undefined,
    data: {} as { [key: string]: any },
    editRowIndex: null
  } as ModalType,
  readOnly: false,
  summary: false,
  treeMode: false,
  treeDragAble: false,
  orderMode: false,
  treeMenuShow: false,
  saveAllButtonShow: false,
  deleteSelectedButtonShow: false,
  descriptionCount: 4,
  detailWidth: '100%',
  addWidth: '100%',
  editWidth: '100%',
  addModalAble: !hideAdd.value,
  editModalAble: !hideEdit.value,
  deleteAble: !hideDelete.value,
  detailAble: !hideDetail.value,
  importAble: !hideImport.value,
  exportAble: !hideExport.value,
  defaultCondition: {} as ConditionListType,
  defaultSort: [] as Array<QuerySortType>,
  hideRefresh: hideRefresh.value,
  plain: false,
  advancedSearchAble: true,
  advancedSearchButton: true
} as TableConfigType)

/**
 * 数据
 */
let dataSource: Ref<Array<any>> = ref([] as Array<any>)
const parsedDataSource: Ref<Array<any>> = ref([] as Array<any>)
const dataSourceMap: Ref<Map<any, any>> = ref(new Map() as Map<any, any>)
const dataSummary = ref({} as { [key: string]: any })
const summaryColumns = [] as Array<string>
const modifyCellMap = new Map<string, ModifyCellType>()
const treeData: Ref<Array<DataNode>> = ref([])
const listData = computed(() => {
  return dataSource.value.map((value) => {
    return { value: value[config.rowKey], label: value[config.nameKey], record: value }
  })
})
/**
 * 表头
 */
const columnArray: Ref<Array<ColumnType>> = ref([] as Array<ColumnType>)
const columnDisplayMap: Ref<Map<any, Array<ColumnType>>> = ref(new Map<any, Array<ColumnType>>())
const columnRaw = new Map<string, ColumnType>()
const columns = computed(() => {
  return columnArray.value.filter(item => columnFilter.value(item)).sort((a: ColumnType, b: ColumnType) => a.order - b.order)
})

/** 外部提供了 summaryCell_{dataIndex} 插槽的列(透传给 PortalSummary, 未提供时保持其默认渲染) */
const summaryForwardColumns = computed(() =>
  columns.value.filter(col => slots['summaryCell_' + col.dataIndex])
)
const textAreaColumns = computed(() => {
  return columnArray.value.filter(item => item.fieldType === FIELD_TYPE.TEXT_AREA)
})
const multiHeadColumns = computed(() => {
  const res = [] as Array<any>
  columns.value.forEach((column: ColumnType) => {
    if (isNotEmpty(column.displayGroupName)) {
      // 首列即带分组名时 res 为空, 直接取 res[length-1] 会抛 TypeError
      const last = res[res.length - 1]
      if (!last || last.title !== column.displayGroupName) {
        res.push({ title: column.displayGroupName, children: columnDisplayMap.value.get(column.displayGroupName) })
      }
    } else {
      res.push(column)
    }
  })
  return res
})
const dictColumnArray: Array<ColumnType> = []
let titleColumn = {} as ColumnType
/**
 * 列显示
 */
const checkedAll = computed({
  get() {
    return columnArray.value.every(column => column.checked)
  },
  set(value: boolean) {
    columnArray.value.forEach(column => {
      if (!column.disabled) {
        column.checked = value
      }
    })
  }
})
const indeterminate = computed(() => {
  const checkedCount = columns.value.filter(column => column.checked).length
  return checkedCount > 0 && checkedCount < columns.value.length
})
const selectedRecord = computed(() => {
  if ((isListMode.value || isGridMode.value) && isNotEmpty(selectedListDataItem.value)) {
    console.debug('selectedRecord', dataSourceMap.value, selectedListDataItem.value[0][config.rowKey], dataSourceMap.value.get(selectedListDataItem.value[0][config.rowKey]))
    return dataSourceMap.value.get(selectedListDataItem.value[0][config.rowKey])
  } else if (isTreeMode.value && isNotEmpty(selectedTreeDataNode.value)) {
    return dataSourceMap.value.get(selectedTreeDataNode.value.key)
  } else {
    return null
  }

})
const selectedEntityName = computed(() => {
  if (isNotEmpty(selectedListDataItem.value)) {
    return selectedListDataItem.value.label
  } else if (isNotEmpty(selectedTreeDataNode.value)) {
    return selectedTreeDataNode.value.title
  } else {
    return null
  }
})
const handleLayoutSiderDisplay = () => {
  layoutSiderDisplay.value = !layoutSiderDisplay.value
  bus.emit(PORTAL_RESIZE)
}
const handleDisplayModeChange = (menuKey: any) => {
  switch (menuKey) {
    case 'tableMode':
      isListMode.value = false
      isTreeMode.value = false
      isGridMode.value = false
      break
    case 'listMode':
      isListMode.value = true
      isTreeMode.value = false
      isGridMode.value = false
      break
    case 'gridMode':
      isListMode.value = false
      isTreeMode.value = false
      isGridMode.value = true
      break
    case 'treeMode':
      isTreeMode.value = true
      isListMode.value = false
      isGridMode.value = false
      break
  }
}
/**
 * 树选择配置
 */
const selectedTreeData = ref(props.selectedTreeData || [])
watch(
  () => props.selectedTreeData,
  (data: Array<any> | undefined) => {
    if (data !== undefined) {
      selectedTreeData.value = data
    }
  },
  {
    immediate: true
  }
)
watch(
  () => selectedTreeData.value,
  (data: Array<any>) => {
    emit('update:selectedTreeData', data)
    emit('selectedData', data)
  })
const selectedTreeDataNode = ref()
/**
 * 列表选择配置
 */
const selectedListDataItem = ref()
const onListDataSearch = (searchName: string, searchStrict: boolean) => {
  const condition = {
    property: config.nameKey,
    value: [searchName?.trim()],
    relation: getDefaultFilterType(FIELD_TYPE.INPUT, searchStrict)
  } as ConditionListType
  queryConditionMap.set(config.nameKey, condition)
  config.currentPage = 1
  queryData()
}
/**
 * 行选择配置
 */
const rowSelection = computed(() => {
  return {
    selectedRowKeys: unref(selectedRowKeys),
    onChange: onSelectChange,
    hideDefaultSelections: true,
    selections: [
      Table.SELECTION_ALL,
      Table.SELECTION_INVERT,
      Table.SELECTION_NONE
    ],
    allowCancelRadio: true,
    columnWidth: props.singleSelect ? 0 : undefined,
    type: props.singleSelect ? 'radio' : 'checkbox',
    getCheckboxProps: rowSelectProps.value,
  }
})
const getRowSelection = () => {
  return rowSelection.value.selectedRowKeys
}
/**
 * 树形菜单是否显示
 */
const showTreeMenu = (show?: boolean) => {
  config.treeMenuShow = show || !config.treeMenuShow
  updateTableWidthAndHeight()
}
//endregion
//region 表格修改
const _getContainer = (name: string, defaultName: string) => {
  let res = document.querySelector(name)
  if (isEmpty(res)) {
    res = document.querySelector(defaultName)
  }
  return () => {
    return res
  }
}

const initCellData = (index: number, dataIndex: string, value: any, id: any) => {
  modifyCellMap.set(index + dataIndex, {
    needUpdated: false,
    current: value,
    original: value,
    rowIndex: index,
    dataIndex: dataIndex,
    id: id
  } as ModifyCellType)
}
const cellUpdate = (index: number, dataIndex: string, v: any) => {
  const modifyCell = modifyCellMap.get(index + dataIndex)
  if (modifyCell) {
    modifyCell.current = v
    modifyCell.needUpdated = v !== modifyCell.original
  }
}
const isCellUpdate = (index: number, column: any): boolean => {
  let result = false
  const modifyCell = modifyCellMap.get(index + column.dataIndex)
  if (modifyCell && isNotEmpty(modifyCell)) {
    if (modifyCell.needUpdated) config.saveAllButtonShow = true
    result = modifyCell.needUpdated
  }
  return result
}
const isRowUpdate = (index: number): boolean => {
  let result = false
  for (let column of columns.value) {
    const modifyCell = modifyCellMap.get(index + column.dataIndex)
    if (modifyCell && isNotEmpty(modifyCell) && modifyCell.needUpdated) {
      result = true
      return result
    }
  }
  return result
}
const saveCell = (args: any) => {
  const modifyCell = modifyCellMap.get(args.recordIndexs[0] + args.column.dataIndex)
  if (modifyCell && modifyCell.needUpdated) {
    // 默认 selective 保持原有逻辑; 传 strict-update 时用 strict 模式, 被清空的单元格能写入 null
    const save = strictUpdate.value ? updateEntity : updateEntitySelective
    save(config.url, {
      [modifyCell.dataIndex]: modifyCell.current,
      [config.rowKey]: modifyCell.id
    }, config.baseDomain).then(() => queryData())
    log('保存单元格内容', { [args.column.dataIndex]: modifyCell.current, [config.rowKey]: modifyCell.id })
  }
  args.hidePopup()
}
const resetCell = (args: any) => {
  const modifyCell = modifyCellMap.get(args.recordIndexs[0] + args.column.dataIndex)
  if (modifyCell && modifyCell.needUpdated) {
    cellUpdate(args.recordIndexs[0], args.column.dataIndex, modifyCell.original)
    dataSource.value[args.recordIndexs[0]][args.column.dataIndex] = modifyCell.original
    log('撤销单元格修改')
  }
  args.hidePopup()
}
const resetRow = (index: any) => {
  for (let column of columnArray.value) {
    const modifyCell = modifyCellMap.get(index + column.dataIndex)
    if (modifyCell && isNotEmpty(modifyCell) && modifyCell.needUpdated) {
      cellUpdate(index, column.dataIndex, modifyCell.original)
      dataSource.value[index][column.dataIndex] = modifyCell.original
    }
  }
  log('撤销行数据修改')
}
const saveRow = (args: any) => {
  let { id, data } = _buildUpdatedRowData(args.recordIndexs[0])
  if (data.size != 0) {
    data.set(config.rowKey, id)
    log('保存行内容', data)
    // 默认 selective 保持原有逻辑; 传 strict-update 时用 strict 模式, 被清空的单元格能写入 null
    const save = strictUpdate.value ? updateEntity : updateEntitySelective
    save(config.url, Object.fromEntries(data), config.baseDomain).then(() => {
      queryData()
      emit('dataChanged')
      args.hidePopup()
    })
  }
}
const _buildUpdatedRowData = (index: any) => {
  let id
  const data = new Map()
  for (let column of columns.value) {
    const modifyCell = modifyCellMap.get(index + column.dataIndex)
    if (modifyCell && isNotEmpty(modifyCell) && modifyCell.needUpdated) {
      data.set(modifyCell.dataIndex, modifyCell.current)
      id = modifyCell.id
    }
  }
  return { id, data }
}
const _buildRowData = (index: any) => {
  let id
  const data = new Map()
  for (let column of columnArray.value) {
    const modifyCell = modifyCellMap.get(index + column.dataIndex)
    if (modifyCell) {
      data.set(modifyCell.dataIndex, modifyCell.current)
      id = modifyCell.id
    }
  }
  return { id, data }
}
const saveAll = () => {
  const dataMap = new Map<number, Map<String, any>>()
  for (let index = 0; index < dataSource.value.length; index++) {
    let { id, data } = _buildUpdatedRowData(index)
    if (data.size != 0) {
      data.set(config.rowKey, id)
      log('保存行内容' + index, data)
      dataMap.set(index, Object.fromEntries(data))
    }
  }
  // 默认 selective 保持原有逻辑; 传 strict-update 时用 strict 模式, 被清空的单元格能写入 null
  const saveList = strictUpdate.value ? updateEntityList : updateEntityListSelective
  saveList(config.url, [...dataMap.values()], config.baseDomain).then(() => { queryData(); emit('dataChanged') })
  log('保存所有内容', dataMap)
}
const deleteSelected = () => {
  Modal.confirm({
    title: '注意',
    icon: createVNode(ExclamationCircleOutlined),
    content: createVNode('div', { style: 'color:red;' }, '即将删除选定' + selectedRowKeys.value.length + '个记录,请确认'),
    onOk() {
      deleteEntityList(config.url, [...selectedRowKeys.value], config.baseDomain).then(() => { queryData(); emit('dataChanged') })
    },
    onCancel() {

    }
  })
}
const deleteRow = (args: any) => {
  Modal.confirm({
    title: '注意',
    icon: createVNode(ExclamationCircleOutlined),
    content: createVNode('div', { style: 'color:red;' }, '即将删除该记录,请确认'),
    onOk() {
      const modifyCell = modifyCellMap.get(args.recordIndexs[0] + args.column.dataIndex)
      if (modifyCell) {
        deleteEntity(config.url, modifyCell.id, config.baseDomain).then(() => { queryData(); emit('dataChanged') })
        log('删除整行内容')
      }
      args.hidePopup()
    },
    onCancel() {
      args.hidePopup()
    }
  })
}
const updateTree = async (info: AntTreeNodeDropEvent) => {
  const dragKey = info.dragNode.key
  treeData.value = getDroppedData(info, treeData)
  const brotherNodes = getBrotherNodes(treeData.value, dragKey, 'key')
  const parentNodes = getAllParentNodes(treeData.value, dragKey, 'key')
  const pid = parentNodes.length ? parentNodes[0].key : null

  let updateOrderData: any = []
  brotherNodes.forEach((node: any, index: number) => {
    updateOrderData.push({ id: node.key, showOrder: index })
  })
  await updateOrder(config.url, updateOrderData, config.baseDomain)
  if (info.dragNode.parent?.key !== pid) {
    await updateTreePid(config.url, {
      id: dragKey,
      pid
    }, config.baseDomain)
  }
  const condition = queryCondition()
  return queryDataAsync(condition)
}
const handleTreeSelected = (selectedKeys: any, e: { selected: boolean, selectedNodes: any, node: any, event: any }) => {
  if (e.selected) {
    // 如果 rowAllowSelect 返回 false，则不允许选中该树节点
    if (props.rowAllowSelect && !props.rowAllowSelect(e.node.dataRef || e.node)) {
      // 从 selectedTreeData 中移除不允许选中的节点
      selectedTreeData.value = selectedKeys.filter((key: any) => {
        const foundNode = e.selectedNodes?.find((n: any) => n.key === key)
        return foundNode && props.rowAllowSelect!(foundNode.dataRef || foundNode)
      })
      return
    }
    selectedTreeDataNode.value = e.node
    emit('selectedData', selectedKeys)
  }
}
watch(
  () => selectedListDataItem.value,
  () => emit('selectedData', selectedListDataItem?.value),
  {
    deep: true
  }
)
// endregion
// region 编辑弹框
const _rowAllowEdit = (record: any) => {
  let allow = !config.readOnly
  allow = allow && !isRowUpdate(record.index) && config.editModalAble
  if (props.rowAllowEdit) {
    allow = allow && props.rowAllowEdit(record)
  }
  return allow
}
const _rowAllowDelete = (record: any) => {
  let allow = !config.readOnly
  allow = allow && !isRowUpdate(record.index)
  if (props.rowAllowDelete) {
    allow = allow && props.rowAllowDelete(record)
  }
  return allow
}
const handleMenuContextView = (recordId: any) => {
  getById(config.url, recordId, config.baseDomain).then(resp => {
    config.modal.data = resp.payload
    openModal('view')
  })
}
const handleMenuContextAdd = (recordId: any) => {
  if (config.parentKey) {
    config.modal.data[`${config.parentKey}`] = recordId
  }
  addRow()
}
const handleMenuContextCopy = (recordId: any) => {
  getById(config.url, recordId, config.baseDomain).then(resp => {
    config.modal.data = resp.payload
    config.modal.data[config.rowKey] = null
    openModal('add')
  })
}
const handleMenuContextModify = (recordId: any) => {
  getById(config.url, recordId, config.baseDomain).then(resp => {
    config.modal.data = resp.payload
    openModal('modify')
  })
}
const handleMenuContextDelete = (recordId: any) => {
  Modal.confirm({
    title: '注意',
    icon: createVNode(ExclamationCircleOutlined),
    content: createVNode('div', { style: 'color:red;' }, '即将删除该记录,请确认'),
    onOk() {
      deleteEntity(config.url, recordId, config.baseDomain).then(() => { queryData(); emit('dataChanged') })
    },
    onCancel() {

    }
  })
}
// 相应确认按钮
const handleModalConfirm = () => {
  switch (config.modal.type) {
    case 'view':
      closeModal()
      break
    case 'add':
      saveAddRow().then(() => doFunctions(queryData, closeModal))
      break
    case 'modify':
      updateEditRow().then(() => doFunctions(queryData, closeModal))
      break
    default:
      closeModal()
  }
}
// 相应取消按钮
const handleModalCancel = () => {
  switch (config.modal.type) {
    case 'view':
      closeModal()
      break
    case 'add':
      config.modal.data = {}
      closeModal()
      break
    case 'modify':
      resetRow(config.modal.editRowIndex)
      closeModal()
      break
    default:
      closeModal()
  }
}
// 相应关闭按钮
const handleModalClose = () => {
  handleModalCancel()
}
// 查看行数据关联信息
const associationRow = (args: any) => {
  const { data } = _buildRowData(args.recordIndexs[0])
  config.modal.data = Object.fromEntries(data)
  if (data.size != 0) {
    config.modal.editRowIndex = args.recordIndexs[0]
  }
  openModal('association')
  args.hidePopup()
}
// 查看行数据详情
const detailRow = (args: any) => {
  console.debug(modifyCellMap, args.recordIndexs[0])
  const { data } = _buildRowData(args.recordIndexs[0])
  config.modal.data = Object.fromEntries(data)
  if (data.size != 0) {
    config.modal.editRowIndex = args.recordIndexs[0]
  }
  openModal('view')
  args.hidePopup()
}
// 添加数据
const addRow = () => {
  openModal('add')

  // 保存已设置的父节点ID（如果存在）
  const existingParentId = config.modal.data?.[config.parentKey]

  // 初始化modal.data
  if (props.bindDefaultValue) {
    config.modal.data = { ...props.bindDefaultValue }
  } else {
    config.modal.data = {}
  }

  // 恢复父节点ID
  if (existingParentId !== undefined && existingParentId !== null) {
    config.modal.data[config.parentKey] = existingParentId
  }

  for (let column of columnArray.value) {
    if (column.addShow && isNotEmpty(column.defaultValue)) {
      config.modal.data[column.dataIndex] = column.defaultValue
    }
  }
  config.modal.editRowIndex = null
}
// 保存添加数据
const saveAddRow = async () => {
  await addEntity(config.url, config.modal.data, config.baseDomain)
  emit('dataChanged')
}
// 模版下载
const templateExport = () => {
  exportTemplate(config.url, config.tableId, downloadFileName.value(config) + '-模版' + '.xlsx', config.baseDomain)
}
const portalUploadModal = ref()
// 上传弹框
const openUploadModal = () => {
  importAddProgress(config.url, config.tableId).then(resp => {
    portalUploadModal.value.openUploadModal(resp)
  })
}
const uploadAdd = async (file: Object, onUploadProgress: Function, onSuccess: Function, onFailed: Function) => {
  return await importAdd(config.url, config.tableId, file, onUploadProgress, config.baseDomain).then(resp => onSuccess(resp)).catch(resp => onFailed(resp))
}
const uploadAddProgress = (onSuccess: Function) => {
  return importAddProgress(config.url, config.tableId).then((resp) => onSuccess(resp))
}
// 打开编辑详情页
const editRow = (args: any) => {
  const { id, data } = _buildRowData(args.recordIndexs[0])
  console.debug('打开编辑详情页', id, data)
  if (data.size != 0) {
    data.set(config.rowKey, id)
    config.modal.data = Object.fromEntries(data)
    config.modal.editRowIndex = args.recordIndexs[0]
  }
  openModal('modify')
  args.hidePopup()
}
// 保存编辑详情页
const updateEditRow = async () => {
  console.debug('原始内容', dataSource.value[config.modal.editRowIndex])
  console.debug('保存内容', config.modal.data)
  return await updateEntity(config.url, {
    ...dataSource.value[config.modal.editRowIndex],
    ...config.modal.data
  }, config.baseDomain)
}
const copyRow = (args: any) => {
  const { id, data } = _buildRowData(args.recordIndexs[0])
  console.debug('打开复制详情页', id, data)
  if (data.size != 0) {
    data.set(config.rowKey, null)
    config.modal.data = Object.fromEntries(data)
    config.modal.editRowIndex = args.recordIndexs[0]
  }
  openModal('add')
  args.hidePopup()
}
const closeModal = () => {
  config.modal.show = false
  config.modal.type = undefined
}
const openModal = (type: 'view' | 'add' | 'modify' | 'association' | undefined) => {
  config.modal.show = true
  config.modal.type = type
}
// endregion

// region 表格搜索

const getAdvancedCondition = () => {
  const queryCondition: QueryType = {
    condition: config.defaultCondition,
    currentPage: config.currentPage,
    pageSize: config.pageSize
  } as QueryType
  queryCondition.sortList = props.defaultSortColumn || config.defaultSort || []
  if (isNotEmpty(querySortMap)) {
    queryCondition.sortList = [...querySortMap.values()]
  }
  if (isNotEmpty(advancedCondition.condition) && isNotEmpty(advancedCondition.condition.conditionList)) {
    if (isNotEmpty(queryCondition.condition)) {
      queryCondition.condition = {
        conditionList: [queryCondition.condition as ConditionListType, advancedCondition.condition as ConditionListType],
        andOr: '0'
      }
    } else {
      queryCondition.condition = {
        conditionList: [advancedCondition.condition as ConditionListType],
        andOr: '0'
      }
    }
  }
  console.debug('queryConditionMap', queryConditionMap)
  if (isNotEmpty(queryConditionMap)) {
    if (isNotEmpty(queryCondition.condition)) {
      queryCondition.condition = {
        conditionList: [queryCondition.condition as ConditionListType, ...queryConditionMap.values()],
        andOr: '0'
      }
    } else {
      queryCondition.condition = {
        conditionList: [...queryConditionMap.values()],
        andOr: '0'
      }
    }
  }
  if (isNotEmpty(props.advanceCondition)) {
    if (isNotEmpty(queryCondition.condition)) {
      queryCondition.condition = {
        conditionList: [queryCondition.condition as ConditionListType, props.advanceCondition as ConditionListType],
        andOr: '0'
      }
    } else {
      queryCondition.condition = {
        conditionList: [props.advanceCondition as ConditionListType],
        andOr: '0'
      }
    }
  }

  return queryCondition
}

const getGeneralCondition = () => {
  const queryCondition: QueryType = {
    conditionList: config.defaultCondition.conditionList,
    sortList: [] as Array<QuerySortType>,
    currentPage: config.currentPage,
    pageSize: config.pageSize
  } as QueryType
  queryCondition.sortList = props.defaultSortColumn || config.defaultSort || []
  if (isNotEmpty(querySortMap)) {
    queryCondition.sortList = [...querySortMap.values()]
  }
  console.debug('queryConditionMap', queryConditionMap)
  if (isNotEmpty(queryConditionMap)) {
    if (isNotEmpty(queryCondition.conditionList)) {
      queryCondition.conditionList = [...queryCondition.conditionList, ...queryConditionMap.values()]
    } else {
      queryCondition.conditionList = [...queryConditionMap.values()]
    }
  }
  if (props.advanceCondition && isNotEmpty(props.advanceCondition)) {
    if (isNotEmpty(queryCondition.conditionList)) {
      queryCondition.conditionList = [...queryCondition.conditionList, ...props.advanceCondition.conditionList]
    } else {
      queryCondition.conditionList = [...props.advanceCondition.conditionList]
    }
  }

  return queryCondition
}
const queryConditionMap = reactive(new Map<string, ConditionListType>())
const querySortMap = reactive(new Map<string, QuerySortType>())

// ==================== 筛选面板(方案B) ====================
const userStore = useUserStore()
// 报表级配置(sys_portal_table.filter_panel JSON)
const panelConfig = computed<any>(() => {
  const raw = config.filterPanel
  if (!raw) return null
  try { return JSON.parse(raw) } catch { return null }
})
// 显隐：prop 优先 > 配置 enabled（缺省不启用）
const panelEnabled = computed(() => {
  if (props.showFilterPanel !== undefined) return props.showFilterPanel
  return !!panelConfig.value?.enabled
})
// 用户在运行态自己增删的筛选项（存本机默认；空 = 跟随配置端 fields）
const panelUserFields = ref<any[]>([])
// 某字段类型默认取哪个关系（优先等于，否则该类型第一个）
const filterPanelFirstRelation = (fieldType: any): number => {
  const allowed: number[] = getRelation(fieldType ?? '')
  return allowed.includes(FILTER_TYPE.EQUAL) ? FILTER_TYPE.EQUAL : (allowed[0] ?? FILTER_TYPE.EQUAL)
}
// 配置字段 + 列元数据（类型/字典）对齐
const panelFields = computed(() => {
  // 依赖字典加载 tick：字典选项异步挂列，完成后重算才能取到 referenceDictOption
  void panelDictTick.value
  // 用户在运行态自己增删过的字段（存本机默认）优先；没有则用配置端 fields
  const userFields = panelUserFields.value
  const srcFields: any[] = (Array.isArray(userFields) && userFields.length > 0)
    ? userFields
    : (Array.isArray(panelConfig.value?.fields) ? panelConfig.value.fields : [])
  if (srcFields.length === 0) return []
  return srcFields.map((f: any) => {
    const col: any = (columns.value || []).find((c: any) => c.dataIndex === f.column)
    return {
      column: f.column,
      label: f.label || col?.title || f.column,
      relation: typeof f.relation === 'number' ? f.relation : filterPanelFirstRelation(col?.fieldType),
      fieldType: col?.fieldType || FIELD_TYPE.INPUT,
      reference: col?.referenceDictOption || [],
      defaultValue: Array.isArray(f.defaultValue) ? f.defaultValue : (f.defaultValue ? [f.defaultValue] : [])
    }
  })
})
// 可添加的字段候选（排除已加过的 + 排除表格自带行号列 index；带类型/字典供添加表单配关系与默认值）
const panelAvailableOptions = computed(() => {
  const used = new Set(panelFields.value.map((f: any) => f.column))
  return (columns.value || [])
    .filter((c: any) => !used.has(c.dataIndex) && c.dataIndex !== 'index')
    .map((c: any) => ({ value: c.dataIndex, label: c.title || c.dataIndex, fieldType: c.fieldType, reference: c.referenceDictOption || [] }))
})
// 用户本地偏好：localStorageMethods 自带项目名前缀；key 含 customerNumber + tableId
const panelLocalKey = computed(() => `portal:filter:${userStore.customerNumber || 'anon'}:${config.tableId || props.tableId}`)
const readPanelLocal = () => {
  try {
    return JSON.parse(localStorageMethods.getLocalStorage(panelLocalKey.value, '{}') || '{}')
  } catch {
    return {}
  }
}
const writePanelLocal = (patch: Record<string, any>) => {
  const cur = readPanelLocal()
  localStorageMethods.setLocalStorage(panelLocalKey.value, JSON.stringify({ ...cur, ...patch, updatedAt: Date.now() }))
}
const panelPositionLocal = ref<'top' | 'left' | null>(null)
const panelExpandedLocal = ref<boolean | null>(null)
// 位置：用户本地 > prop > 配置 > 'top'（左侧仅无左栏时可选，容器侧判断）
const panelPosition = computed<'top' | 'left'>(() =>
  panelPositionLocal.value ?? props.filterPanelPosition ?? panelConfig.value?.position ?? 'top'
)
// 展开：用户本地 > prop > 配置 > false
const panelExpanded = computed(() =>
  panelExpandedLocal.value ?? props.filterPanelExpanded ?? !!panelConfig.value?.expanded
)
// 左侧模式（面板已启用+在展开态+位置=left）：外层走 grid 左栏
const panelInlineLeft = computed(() =>
  panelEnabled.value && panelExpanded.value && panelPosition.value === 'left' && panelFields.value.length > 0
)
// 左栏出现/消失 = 表格可用宽度变化（同树形折叠），通知 s-table 重算列宽
watch(panelInlineLeft, () => {
  bus.emit(PORTAL_RESIZE)
})
const panelInlineTop = computed(() =>
  panelEnabled.value && panelExpanded.value && panelPosition.value === 'top' && panelFields.value.length > 0
)
const panelValues = ref<Record<string, any[]>>({})
const panelHasUserDefault = ref(false)
// 字典选项是异步挂到列对象上的（且赋在原始对象上，不触发响应式）——字典加载完后 bump 此 tick 让 panelFields 重算拿到选项
const panelDictTick = ref(0)
// 用用户默认条件(有) / 配置默认值(无) 填充面板
const initPanelValues = (force = false) => {
  // 已在用/用户已编辑过就不覆盖；force=true 仅在配置切换时重置
  if (!force && Object.keys(panelValues.value || {}).length > 0) return
  const local = readPanelLocal()
  const hasUser = local && typeof local.defaultConditions === 'object' && local.defaultConditions !== null
  panelHasUserDefault.value = !!hasUser
  const src: any = hasUser ? local.defaultConditions : {}
  const vals: Record<string, any[]> = {}
  panelFields.value.forEach((f: any) => {
    const sv = src[f.column]
    vals[f.column] = Array.isArray(sv) ? sv : (sv !== undefined && sv !== null && sv !== '' ? [sv] : [...f.defaultValue])
  })
  panelValues.value = vals
}
watch([() => config.filterPanel, () => config.tableId], () => {
  const local = readPanelLocal()
  if (local.position === 'top' || local.position === 'left') panelPositionLocal.value = local.position
  if (typeof local.expanded === 'boolean') panelExpandedLocal.value = local.expanded
  // 用户自定义字段清单：有则用它覆盖配置端 fields
  panelUserFields.value = Array.isArray(local.userFields) ? local.userFields : []
  initPanelValues(true)
}, { immediate: true })
// 🔴 panelFields 依赖的列/字典是异步就绪的：配置 watch 首次跑时字段可能为空，
// 此时 panelValues 会是空对象 → 面板显示但条件不生效。字段数量变化时补一次初始化（不覆盖用户已编辑值）
watch(() => panelFields.value.length, () => initPanelValues())
// 面板条件（并入查询，独立于 search-tag）
const panelConditionList = computed<ConditionListType[]>(() => {
  if (!panelEnabled.value) return []
  const list: any[] = []
  panelFields.value.forEach((f: any) => {
    const v = panelValues.value[f.column]
    if (Array.isArray(v) && v.length > 0 && v.some((x: any) => x !== undefined && x !== null && x !== '')) {
      list.push({ property: f.column, value: expandMonthRange(f.relation, v), relation: f.relation })
    }
  })
  return list as ConditionListType[]
})
// 月份区间边界归一化：BETWEEN 且两侧都是 yyyyMM → 起始月第一天 00:00:00 ~ 结束月最后一天 23:59:59.999
// （DB 存 datetime，结束月若只到月首 00:00:00 会丢最后一天整天）
const expandMonthRange = (relation: any, v: any[]) => {
  const isRange = relation === FILTER_TYPE.BETWEEN || relation === FILTER_TYPE.NOT_BETWEEN
  if (isRange && v.length === 2 && v.every((x: any) => /^\d{6}$/.test(String(x)))) {
    return monthRangeToDatetime(String(v[0]), String(v[1])) || v
  }
  return v
}
const onPanelExpandedChange = (v: boolean) => {
  panelExpandedLocal.value = v
  writePanelLocal({ expanded: v })
}
// 工具栏开关：展开/收起
const togglePanelExpanded = () => onPanelExpandedChange(!panelExpanded.value)
// 右键菜单切换位置（上方/左侧）
// 菜单 key 在 antdv 里是 Key(string|number), 位置只认 'top'/'left' 两个字符串
const onPositionMenu = ({ key }: { key: string | number }) => onPanelPositionChange(String(key) as 'top' | 'left')
// 位置切换（顶栏分段控件调用）；左侧布局接入后生效
// 右键菜单切换位置：切换后展开面板（让用户看到结果）并通知表格重算宽度
const onPanelPositionChange = (v: 'top' | 'left') => {
  panelPositionLocal.value = v
  panelExpandedLocal.value = true
  writePanelLocal({ position: v, expanded: true })
  bus.emit(PORTAL_RESIZE)
}
// 使用态展示副本：panelValues 里的 ${} 变量在前端能解析的换成真值给胶囊显示
// （用户看到 202611 这样的值、可改任意字面值，而不是改占位符）；
// panelValues 始终保持原 token——查询交后端解析、存默认不把月份固死
const panelDisplayValues = computed<Record<string, any[]>>(() => {
  const out: Record<string, any[]> = {}
  Object.entries(panelValues.value || {}).forEach(([k, arr]) => {
    out[k] = Array.isArray(arr)
      ? arr.map((x: any) => {
        if (typeof x === 'string') {
          const t = x.trim()
          if (t.startsWith('${') && t.endsWith('}')) {
            const r = resolveDynamicVariable(t)
            if (r && r !== t) return r
          }
        }
        return x
      })
      : arr
  })
  return out
})
// 胶囊单字段编辑：只落改动列（展示副本里未动的列仍是 token，不会被冲掉）
const onPanelValueChange = (column: string, v: any[]) => {
  panelValues.value = { ...panelValues.value, [column]: v }
}
// 「我的筛选项」管理弹窗（复用配置端筛选面板编辑器 local 模式）
const panelManageOpen = ref(false)
// 弹窗可选字段 = 全部真实列（排除行号列 index），带类型与列上已挂的字典/树选项
const panelManageAvailableFields = computed(() => (columns.value || [])
  .filter((c: any) => c.dataIndex !== 'index')
  .map((c: any) => ({ property: c.dataIndex, title: c.title, fieldType: c.fieldType, referenceOptions: c.referenceDictOption || [] })))
// local 编辑器保存：清单落「我的字段」，有默认值的字段直接预填进当前值（使用态即见）；
// 同时直接持久化本机（清单+当前值）——弹窗保存即生效可刷新，恢复默认/绿点随之点亮
const onPanelSaveLocal = (fields: Array<{ column: string, label: string, relation: number, defaultValue: string[] }>) => {
  panelUserFields.value = (fields || []).map(f => ({
    column: f.column,
    label: f.label,
    relation: f.relation,
    defaultValue: Array.isArray(f.defaultValue) ? f.defaultValue : []
  }))
  const vals = { ...panelValues.value }
  panelUserFields.value.forEach((f: any) => {
    if (Array.isArray(f.defaultValue) && f.defaultValue.length > 0) vals[f.column] = [...f.defaultValue]
    else if (vals[f.column] === undefined) vals[f.column] = []
  })
  panelValues.value = vals
  writePanelLocal({ userFields: panelUserFields.value, defaultConditions: panelValues.value })
  panelHasUserDefault.value = true
  panelManageOpen.value = false
  message.success('已保存我的筛选项')
}
// 快捷添加（面板「添加筛选项」）：与移除同口径——userFields 为空时先把配置清单物化成「我的字段」再追加；
// 关系缺省按该字段类型允许项取「等于」(与面板首选项同规则)
const onPanelAddField = (column: string, relation?: number, defaultValue?: any[]) => {
  if (!column) return
  const base = (panelUserFields.value && panelUserFields.value.length > 0)
    ? panelUserFields.value.map((f: any) => ({ ...f }))
    : (Array.isArray(panelConfig.value?.fields) ? panelConfig.value!.fields : []).map((f: any) => ({ ...f }))
  if (!base.some((f: any) => f.column === column)) {
    const meta = panelManageAvailableFields.value.find((f: any) => f.property === column)
    base.push({
      column,
      label: meta?.title || column,
      relation: relation ?? FILTER_TYPE.EQUAL,
      defaultValue: Array.isArray(defaultValue) ? [...defaultValue] : []
    })
  }
  panelUserFields.value = base
  if (panelValues.value[column] === undefined) {
    panelValues.value = { ...panelValues.value, [column]: Array.isArray(defaultValue) ? [...defaultValue] : [] }
  }
}
// 快捷移除（胶囊行尾 ×）：userFields 为空时先把配置清单物化成「我的字段」再删，
// 否则删的是空数组、配置字段删不掉
const onPanelRemoveField = (column: string) => {
  const base = (panelUserFields.value && panelUserFields.value.length > 0)
    ? panelUserFields.value.map((f: any) => ({ ...f }))
    : (Array.isArray(panelConfig.value?.fields) ? panelConfig.value!.fields : []).map((f: any) => ({ ...f }))
  panelUserFields.value = base.filter((f: any) => f.column !== column)
  const vals = { ...panelValues.value }
  delete vals[column]
  panelValues.value = vals
}
const onPanelSearch = () => {
  config.currentPage = 1
  queryData()
}
const onPanelReset = () => {
  const vals: Record<string, any[]> = {}
  panelFields.value.forEach((f: any) => { vals[f.column] = [...f.defaultValue] })
  panelValues.value = vals
  config.currentPage = 1
  queryData()
}
const onPanelSaveDefault = () => {
  // 同时保存「我的字段清单」和当前值
  writePanelLocal({ defaultConditions: panelValues.value, userFields: panelUserFields.value })
  panelHasUserDefault.value = true
  message.success('已存为本机默认')
}
const onPanelResetDefault = () => {
  const cur = readPanelLocal()
  delete cur.defaultConditions
  delete cur.userFields
  localStorageMethods.setLocalStorage(panelLocalKey.value, JSON.stringify(cur))
  panelHasUserDefault.value = false
  panelUserFields.value = []
  initPanelValues(true)
  message.success('已恢复配置默认')
}
// 表头筛选角标：该列生效筛选值的个数（BETWEEN 拆键 dataIndex+'0'/'1' 各计 1）
const getFilterCount = (dataIndex: any): number => {
  if (!dataIndex) return 0
  const condition = queryConditionMap.get(dataIndex)
  if (condition) {
    const value = condition.value as unknown
    return Array.isArray(value) && value.length > 0 ? value.length : 1
  }
  let count = 0
  if (queryConditionMap.has(dataIndex + '0')) count++
  if (queryConditionMap.has(dataIndex + '1')) count++
  return count
}
// 用于通知列筛选器清空的信号
const clearFilterColumns = reactive(new Set<string>())
const initQueryCondition = () => {
  config.currentPage = 1
  config.pageSize = props.pageSize
  queryConditionMap.clear()
  querySortMap.clear()
}

const handleSearchConditionChanged = (selectedKeys: any, dataIndex: any, relation: any, filterStrict: boolean) => {
  console.log('handleSearchConditionChanged', selectedKeys, dataIndex, relation, filterStrict)
  if (isNotEmpty(selectedKeys)) {
    if (relation === FILTER_TYPE.BETWEEN && !filterStrict) {
      const conditionArray = [] as Array<ConditionListType>
      conditionArray.push(
        {
          property: dataIndex,
          value: [selectedKeys[0]],
          relation: FILTER_TYPE.GREATER
        } as ConditionListType,
        {
          property: dataIndex,
          value: [selectedKeys[1]],
          relation: FILTER_TYPE.LESS
        } as ConditionListType
      )
      queryConditionMap.set(dataIndex + '0', conditionArray[0])
      queryConditionMap.set(dataIndex + '1', conditionArray[1])
    } else {
      const condition = {} as ConditionListType
      condition.property = dataIndex
      condition.value = selectedKeys
      condition.relation = relation
      queryConditionMap.set(dataIndex as string, condition)
    }
  } else {
    queryConditionMap.delete(dataIndex as string)
    queryConditionMap.delete(dataIndex + '0' as string)
    queryConditionMap.delete(dataIndex + '1' as string)
  }
}

// 处理删除单个搜索条件标签
const handleRemoveSearchTag = (dataIndex: string) => {
  queryConditionMap.delete(dataIndex)
  queryConditionMap.delete(dataIndex + '0')
  queryConditionMap.delete(dataIndex + '1')
  // 通知对应列筛选器清空
  clearFilterColumns.add(dataIndex)
  config.currentPage = 1
  queryData()
}

// 处理删除排序标签
const handleRemoveSortTag = (dataIndex: string) => {
  querySortMap.delete(dataIndex)
  // 递增 key 强制刷新表格，清除表头排序状态
  config.key++
  config.currentPage = 1
  queryData()
}

// 处理清空所有搜索条件标签
const handleClearAllSearchTags = () => {
  // 收集所有需要清空的列
  for (const [key] of queryConditionMap) {
    // 移除后缀获取原始 dataIndex
    const dataIndex = String(key).replace(/[01]$/, '')
    clearFilterColumns.add(dataIndex)
  }
  queryConditionMap.clear()
  // 如果有排序条件，需要刷新表格
  if (querySortMap.size > 0) {
    config.key++
  }
  querySortMap.clear()
  config.currentPage = 1
  queryData()
}

const onFilterDropdownOpenChange = (visible: boolean) => {
  if (!visible) {
    config.currentPage = 1
    queryData()
  }
}

const selectedRowKeys = ref<Array<string>>([])
const onSelectChange = (changedRowKeys: any) => {
  selectedRowKeys.value = changedRowKeys
  const selectedData = selectedRowKeys.value.map(key => {
    return dataSourceMap.value.get(key)
  })
  if (isListMode.value || isGridMode.value) {
    selectedListDataItem.value = selectedData || []
  }
  if (isNotEmpty(selectedRowKeys.value)) {
    config.deleteSelectedButtonShow = true
  } else {
    config.deleteSelectedButtonShow = false
  }
  console.debug('selectedRowKeys changed: ', changedRowKeys, selectedData)
  emit('selectedData', selectedData)
}
const handleTableChange = (pagination: { current: number, pageSize: number, total: number, size: number },
                           filter: any,
                           column: any,
                           data: { currentDataSource: any[], action: string }) => {
  console.log('handleTableChange', pagination, filter, column, data)
  if (data.action === 'sort') {
    querySortMap.clear()
    if (isNotEmpty(column.order)) {
      querySortMap.set(column.columnKey,
        {
          property: column.column.dbField ? column.column.dbField : column.columnKey,
          type: (column.order === 'ascend' ? 0 : 1)
        })
    }
    queryData()
  }
}
const handleRowDragEnd = () => {
  nextTick(() => {
    let updateOrderData: any = []
    dataSource.value.forEach((node: any, index: number) => {
      updateOrderData.push({
        id: node[config.rowKey],
        showOrder: (index + 1) + config.pageSize * (config.currentPage - 1)
      })
    })
    _updateOrder(updateOrderData)
  })
}

const handleColumnDragEnd = (arg: { column: ColumnType, targetColumn: ColumnType }) => {
  nextTick(async () => {
    const itemToMove = columnArray.value.find((item: ColumnType) => item.dataIndex === arg.column.dataIndex)
    if (!itemToMove) return
    const remainingItems = columnArray.value.filter((item: ColumnType) => item.dataIndex !== arg.column.dataIndex)
    remainingItems.splice(arg.targetColumn.order - 1, 0, itemToMove)
    remainingItems.forEach((item, index) => {
      item.order = index + 1
    })
    for (const column of columnArray.value) {
      column.tableId && await db.update('portalColumn', column)
    }
    columnArray.value.sort((a, b) => a.order - b.order)
  })
}

const handleColumnReset = async () => {
  await db.deleteByProperty('portalColumn', 'tableId', config.tableId)
  refresh()
}

const handleColumnChecked = async () => {
  for (const column of columnArray.value) {
    column.tableId && await db.update('portalColumn', column)
  }
}

const _updateOrder = (data: Array<UpdateOrderType>) => {
  updateOrder(config.url, data, config.baseDomain).then(() => queryData())
}

const handleExpand = (expanded: boolean, record: any) => emit('expand', expanded, record)

// 处理行点击事件
const handleCustomRow = (record: any) => {
  return {
    onClick: (event: MouseEvent) => {
      // 如果禁用了行选择，则不处理
      if (hideRowSelection.value) {
        return
      }
      
      // 如果点击的是输入框、按钮等交互元素，不处理行选中
      const target = event.target as HTMLElement
      const isInteractiveElement = target?.closest('input, button, a, select, textarea, .ant-btn')
      const hasEditableParent = target?.closest('.surely-table-cell-edit-wrapper')
      
      if (isInteractiveElement || hasEditableParent) {
        return
      }
      
      const rowKey = record[config.rowKey]
      const currentKeys = [...selectedRowKeys.value]
      
      if (props.singleSelect) {
        // 单选模式：如果已选中则取消选中，否则选中当前行
        if (currentKeys.includes(rowKey)) {
          onSelectChange([])
        } else {
          onSelectChange([rowKey])
        }
      } else {
        // 多选模式：切换选中状态
        const index = currentKeys.indexOf(rowKey)
        if (index > -1) {
          // 已选中，则取消选中
          currentKeys.splice(index, 1)
        } else {
          // 未选中，则添加到选中列表
          currentKeys.push(rowKey)
        }
        onSelectChange(currentKeys)
      }
    }
  }
}

const advancedCondition = reactive({
  show: false,
  condition: {} as ConditionType,
  columnArray: [] as Array<any>,
  okText: '查询'
})
// endregion

//region 常用功能函数

const queryCondition = () => {
  let query: QueryType
  if (config.advancedSearchAble) {
    query = getAdvancedCondition()
    // 递归所有条件 替换${}动态值
    resolve(query.condition)
  } else {
    query = getGeneralCondition()
    resolve(query.conditionList)
  }

  // 筛选面板条件并入（独立于 search-tag；面板值可能含 ${} 变量，交后端解析）
  if (isNotEmpty(panelConditionList.value)) {
    resolve(panelConditionList.value)
    // 🔴 通道不能混：advancedQuery 只读 query.condition，generalQuery 只读 query.conditionList。
    // 高级模式下即使原 condition 为空也要塞进 condition，写 conditionList 会被静默丢弃（曾因此点查询不生效）
    if (config.advancedSearchAble) {
      const existing = isNotEmpty(query.condition) ? [query.condition as ConditionListType] : []
      query.condition = {
        conditionList: [...existing, ...panelConditionList.value],
        andOr: '0'
      }
    } else {
      query.conditionList = [...(query.conditionList || []), ...panelConditionList.value]
    }
  }
  
  if (isNotEmpty(props.selectColumnCondition)) {
    query = { ...query, selectColumnCondition: props.selectColumnCondition }
  }
  if (isNotEmpty(props.selectColumnList)) {
    query = { ...query, selectColumnList: props.selectColumnList }
  }
  if (isNotEmpty(props.distinct)) {
    query = { ...query, distinct: props.distinct }
  }

  return query
}
const getConfig = () => {
  return config
}
const getData = () => {
  return dataSource.value
}
/**
 * 获取数据
 */
const allTextAreaColumnsNotEmpty = (record: DefaultRecordType) => {
  if (isNotEmpty(textAreaColumns.value)) {
    for (let checkColumn of textAreaColumns.value) {
      if (isNotEmpty(record[checkColumn.dataIndex])) {
        return true
      }
    }
  }
  return false
}

/**
 * 自定义展开按钮渲染
 * 当 expandable 为 false 时返回 null，完全不显示按钮
 */
const customExpandIcon = (props: { prefixCls: string; expanded: boolean; record: any; disabled: boolean; onExpand: (record: any, e: MouseEvent) => void }) => {
  const { expanded, disabled, onExpand, record } = props
  // 如果不可展开，返回 null 完全隐藏按钮
  if (disabled) {
    return null
  }

  // 渲染自定义展开按钮：白色背景、蓝色图标
  return h(
      'span',
      {
        class: ['custom-expand-icon', expanded ? 'custom-expand-icon-expanded' : 'custom-expand-icon-collapsed'],
        onClick: (e: MouseEvent) => {
          e.stopPropagation()
          onExpand(record, e)
        }
      },
      // 加号或减号图标
      expanded ? '−' : '+'
  )
}
const queryData = () => {
  // 外部组件调用queryData接口 尚未完成初始化
  if (config.url) {
    const condition = queryCondition()
    if (config.treeMode) {
      queryTreeData()
    }
    if (config.summary && !config.plain) {
      getDataSummary(condition)
    }
    queryDataAsync(condition).then(data => {
      initData(data)
    })
  }

}
const initData = (data: Array<any>) => {
  data = props.dataTransformer ? (props.dataTransformer(data || []) || []) : (data || [])
  dataSource.value = data
  parsedDataSource.value = []
  config.saveAllButtonShow = false
  for (let index in data) {
    // 数据模式(前端提供数据)不会经过 queryDataAsync 的 uuid 赋值, 在此补充分配
    if (config.rowKey === AUTO_UUID_ROW_KEY && isEmpty(data[index][config.rowKey])) {
      data[index][config.rowKey] = uuid()
    }
    // 计算衍生字段（computedColumns）
    if (props.computedColumns) {
      for (const [field, formula] of Object.entries(props.computedColumns)) {
        try {
          data[index][field] = formula(data[index])
        } catch (e) {
          console.warn(`计算字段 ${field} 失败:`, e)
          data[index][field] = null
        }
      }
    }
    const parsedData = _.cloneDeep(data[index])
    dataSourceMap.value.set(data[index][config.rowKey], data[index])
    columnArray.value.forEach((column: ColumnType) => {
      initCellData(Number(index), column.dataIndex, data[index][`${column.dataIndex}`], data[index][`${config.rowKey}`])
      parse(parsedData, Number(index), column, config)
    })
    parsedDataSource.value.push(parsedData)
  }
  onSelectChange([])
  // 弹窗场景数据渲染后表头/分页器才出现在 DOM 里, 补一次实测高度
  if (props.heightBias != null) {
    nextTick(() => _updateTableSize())
  }
}
const queryDataAsync = async (condition: QueryType) => {
  const resolve = (res: any) => {
    config.total = res.payload.total
    const data = []
    for (let record of res.payload.records) {
      for (let dictColumn of dictColumnArray) {
        if (typeof record[`${dictColumn.dataIndex}`] === 'number') {
          record[`${dictColumn.dataIndex}`] = String(record[`${dictColumn.dataIndex}`])
        }
      }
      if (config.rowKey === AUTO_UUID_ROW_KEY) {
        record[config.rowKey] = uuid()
      }
      data.push(record)
    }
    return data
  }
  if (config.plain) {
    return await data.value?.slice(
      (config.currentPage - 1) * config.pageSize,
      (config.currentPage - 1) * config.pageSize + config.pageSize
    ) || []
  } else {
    if (props.query) {
      return await props.query(config.url, condition).then(resolve)
    } else {
      if (config.advancedSearchAble) {
        return await advancedQuery(config.url, condition, config.baseDomain, true, showLoading.value, props.selectColumnList, props.distinct).then(resolve)
      } else {
        return await generalQuery(config.url, condition, config.baseDomain, true, showLoading.value, props.selectColumnList, props.distinct).then(resolve)
      }
    }
  }
}
/**
 * 导出载荷(多Sheet导出复用): 返回格式化后的全量数据 + 展示列结构。
 * plain(透视/外部数据)模式: 直接取内存数据(聚合结果本身即全量);
 * 列表模式: 走导出专用全量接口(generalSelect/advancedSelect, 与页面分页查询不同接口)。
 * 页面显示总计行时末尾追加同款总计行(buildSummaryExportRow 与 PortalSummary 同口径)。
 */
const getExportPayload = (): Promise<{ rows: any[], columns: any[], rawColumns: any[] }> => {
  const exportColumns = props.multiHeader ? multiHeadColumns.value : columns.value
  const appendSummaryRow = (rows: any[]) => {
    const summaryRow = buildSummaryExportRow(config.summary, config.plain, dataSummary.value, collectLeafColumns(exportColumns), props.summaryLabelColumn)
    if (summaryRow) {
      rows.push(summaryRow)
    }
  }
  if (config.plain) {
    let exportDataArray
    if (isNotEmpty(data.value)) {
      exportDataArray = []
      for (const index in data.value) {
        const parsedData = _.cloneDeep(data.value[Number(index)])
        columnArray.value.forEach((column: ColumnType) => {
          parse(parsedData, Number(index), column, config)
        })
        exportDataArray.push(parsedData)
      }
    } else {
      exportDataArray = [...parsedDataSource.value]
    }
    appendSummaryRow(exportDataArray)
    return Promise.resolve({ rows: exportDataArray, columns: exportColumns, rawColumns: columns.value })
  }
  // 非数据模式(列表)才有全量查询: url 空(初始化未完成/配置缺失)时直接报错,
  // 避免以空路径发出 /advanced/select 这类打到站点根的无效请求
  if (!config.url) {
    throw new Error(`报表「${config.title || props.tableId}」数据源未就绪或未配置, 无法导出`)
  }
  const fetchAll = config.advancedSearchAble
    ? advancedSelect(config.url, queryCondition(), config.baseDomain, true, true, props.selectColumnList, props.distinct)
    : generalSelect(config.url, queryCondition(), config.baseDomain, true, true, props.selectColumnList, props.distinct)
  return fetchAll.then((resp: any) => {
    const dataArray = resp.payload || []
    for (const index in dataArray) {
      columnArray.value.forEach((column: ColumnType) => {
        parse(dataArray[index], Number(index), column, config)
      })
    }
    appendSummaryRow(dataArray)
    return { rows: dataArray, columns: exportColumns, rawColumns: columns.value }
  })
}

/**
 * 等待初始化完成(列配置已构建): 多Tab宿主导出未激活成员时, 后台挂载组件后
 * 需等 initConfig 完成(列结构就绪)才能取导出载荷
 */
const whenReady = (): Promise<void> => {
  if (columnArray.value.length > 0) {
    return Promise.resolve()
  }
  return new Promise<void>((resolve) => {
    // 监听长度而非数组引用: 列是 push 原地填充, watch(ref) 只认 .value 引用替换,
    // 永远不触发(曾致多Sheet导出后台成员永久等待、按钮转圈不落)
    const stop = watch(() => columnArray.value.length, (len) => {
      if (len > 0) {
        stop()
        clearTimeout(timer)
        resolve()
      }
    })
    // 列构建异常/空列兜底: 超时放行, 由 getExportPayload 的 url 兜底抛出明确报错
    const timer = setTimeout(() => {
      stop()
      resolve()
    }, 20000)
  })
}

const getDataSummary = async (condition: QueryType) => {
  if (config.advancedSearchAble) {
    return advancedSummary(config.url, condition, summaryColumns, config.baseDomain)
      .then((resp: any) => dataSummary.value = resp.payload)
  } else {
    return generalSummary(config.url, condition, summaryColumns, config.baseDomain)
      .then((resp: any) => dataSummary.value = resp.payload)
  }

}
/**
 * 分页变更
 */
const paginationChange = () => {
  queryData()
}
/**
 * 导出
 */
const download = () => {
  const downloadFunc = () => {
    getExportPayload().then(({ rows, columns: exportColumns }) => {
      excelExport(rows, exportColumns, columns.value, downloadFileName.value(config))
    })
  }
  if (config.total > 1000) {
    Modal.confirm({
      title: '下载数据量过大',
      icon: createVNode(ExclamationCircleOutlined),
      content: createVNode('div', {}, '注意: 单次下载数量' + config.total + '条可能会失败, 请设置恰当条件'),
      okText: '取消',
      cancelText: '继续下载',
      onOk() {

      },
      onCancel() {
        downloadFunc()
      }
    })
  } else {
    downloadFunc()
  }

}
/**
 * 刷新
 */
const refresh = () => {
  init().then(data => initData(data))
}
/**
 * 初始化
 */
const init = async () => {
  console.log('init start')
  console.debug(props)
  updateTableWidthAndHeight()
  initQueryCondition()
  // 外部指定行主键时立即生效: 不等 initConfig 完成, 避免窗口期内 s-table 仍按默认 'id' 取 key
  // (前端聚合数据行无 id, key 全 undefined 会触发 surely-table duplicate key 渲染错位)
  if (props.rowKeyField) {
    config.rowKey = props.rowKeyField
  }
  await initConfig()
  initFinished = true

  if (config.treeMode) {
    await queryTreeData()
  }
  _statisticButton.value = props.statisticButton
  const condition = queryCondition()
  if (config.summary && !config.plain) {
    await getDataSummary(condition)
  }
  return await queryDataAsync(condition)
}
/** 当前被降级成弹性列的 dataIndex, 用于渲染列变化时先还原再重选 */
let elasticColumnKey: any = undefined

/** 递归取叶子列: 多级表头的壳列没有宽度语义 */
const collectLeafColumns = (list: Array<ColumnType>): Array<ColumnType> => {
  const leaves: Array<ColumnType> = []
  for (const column of list) {
    if (column.children && column.children.length > 0) {
      leaves.push(...collectLeafColumns(column.children as Array<ColumnType>))
    } else {
      leaves.push(column)
    }
  }
  return leaves
}

/**
 * 列宽全配置的表格铺满: 把最后一个非锁定列改成弹性(去掉 width, 原配置值转成 minWidth 兜底),
 * 剩余宽度交给库算 ⇒ 表头/数据行/汇总行读同一份数字
 * 只在建列完成(表格随后重挂载)或渲染列集合变化时改写: 挂载后就地改 column.width 只传得到表头,
 * 数据行与汇总行仍按挂载时缓存的定宽布局渲染, 会变成单边撑开
 */
const applyElasticColumn = () => {
  const rendered = props.multiHeader ? multiHeadColumns.value : columns.value
  if (isNotEmpty(elasticColumnKey)) {
    const previous = collectLeafColumns(columnArray.value).find(column => column.dataIndex === elasticColumnKey)
    if (previous && isNotEmpty(previous.minWidth)) {
      previous.width = previous.minWidth
      // ColumnType 上 minWidth/width 是必填声明, 但运行期要"删掉"交还库算宽 ⇒ 走宽松视图
      delete (previous as any).minWidth
    }
    elasticColumnKey = undefined
  }
  const leaves = collectLeafColumns(rendered)
  // 已有自动列(宽度配成 0)时库本就会铺满, 不抢它的填充
  if (leaves.length === 0 || leaves.some(column => typeof column.width !== 'number' || column.width <= 0)) {
    return
  }
  const elastic = [...leaves].reverse().find(column => !column.fixed)
  if (!elastic) {
    return
  }
  elastic.minWidth = elastic.width
  delete (elastic as any).width
  elasticColumnKey = elastic.dataIndex
}

const initConfig = async () => {
  // 外部直传配置优先(smart-query plan 推导产物与 sys_portal_table 记录同构): 无 tableId 记录可拉时跳过查询
  const loadConfigRes = async () => props.portalConfig
    ? { payload: props.portalConfig }
    : await getPortalConfig(config.tableId)
  return await loadConfigRes().then(async res => {
    // [DEBUG] Portal 初始化诊断
    console.log('[Portal DEBUG] tableId:', config.tableId)
    console.log('[Portal DEBUG] getPortalConfig response:', res)
    if (!res || !res.payload) {
      console.error('[Portal DEBUG] ❌ Portal 配置不存在! tableId =', config.tableId)
      console.error('[Portal DEBUG] 请在后台 Portal配置管理 中添加 tableCode =', config.tableId, '的配置')
      return
    }
    console.log('[Portal DEBUG] ✅ Portal 配置已加载:', {
      tableId: config.tableId,
      displayName: res.payload.displayName,
      url: res.payload.url,
      readOnly: res.payload.readOnly,
      idColumn: res.payload.idColumn,
      columns: res.payload.columns?.length || 0,
      // 诊断筛选面板：确认运行态是否拿到 filter_panel（json 字符串）
      filterPanel: res.payload.filterPanel
    })
    dictColumnArray.length = 0
    columnArray.value.length = 0
    columnDisplayMap.value.clear()
    advancedCondition.columnArray = []
    summaryColumns.length = 0
    const index = _.cloneDeep(indexColumn)
    index.width = props.indexWidth
    index.title = props.indexTitle
    if(index.width !== 0) {
      columnArray.value.push(index)
      columnRaw.set(index.dataIndex, _.cloneDeep(index))
    }
    const tableConfig = res.payload
    config.title = tableConfig.displayName
    config.size = tableConfig.size
    config.loading = false
    config.rowKey = props.rowKeyField || tableConfig.idColumn
    config.nameKey = tableConfig.nameColumn
    config.readOnly = tableConfig.readOnly === '1'
    if (props.readOnly) {
      config.readOnly = true
    }
    if (data.value !== undefined) {
      config.plain = true
      config.readOnly = true
    }
    config.url = tableConfig.url
    // 筛选面板配置(sys_portal.filter_panel JSON 字符串)：initConfig 是逐字段白名单拷贝，漏了就不渲染
    config.filterPanel = tableConfig.filterPanel
    console.log('[Portal DEBUG] 筛选面板:', {
      raw: config.filterPanel,
      enabled: panelEnabled.value,
      fields: panelFields.value.length,
      position: panelPosition.value,
      treeMode: config.treeMode
    })
    // 汇总行显隐: 外部 summaryVisible 三态覆盖(透视表按自身配置决定), 未传时按 sys_portal.summary 与 summaryData 判定
    config.summary = props.summaryVisible ?? (tableConfig.summary === '1' || isNotEmpty(props.summaryData))
    if (isNotEmpty(props.summaryData)) {
      dataSummary.value = props.summaryData!
    }
    config.advancedSearchAble = tableConfig.advanced === '1' && props.advance
    config.advancedSearchButton = config.advancedSearchAble && props.advanceButton
    config.treeMode = isNotEmpty(tableConfig.pidColumn) && isEmpty(data.value)
    config.parentKey = tableConfig.pidColumn
    config.orderMode = isNotEmpty(tableConfig.orderColumn)
    config.treeDragAble = tableConfig.treeDrag === '1'
    config.descriptionCount = tableConfig.descriptionCount
    config.detailWidth = tableConfig.detailWidth + '%'
    config.addWidth = tableConfig.addWidth + '%'
    config.editWidth = tableConfig.editWidth + '%'
    // 外部显式指定弹框宽度时覆盖后端全宽配置(如项目调整这类字段很少的表单)
    if (props.modalWidth) {
      config.addWidth = props.modalWidth
      config.editWidth = props.modalWidth
    }
    config.importAble = tableConfig.importAble === '1' && !hideImport.value
    config.exportAble = tableConfig.exportAble === '1' && !hideExport.value
    if (isEmpty(config.url)) {
      message.error('尚未配置访问地址')
      throw new Error('尚未配置访问地址')
    }
    if (isEmpty(config.rowKey)) {
      message.error('尚未配置id字段')
      throw new Error('尚未配置id字段')
    }
    if (tableConfig.defaultCondition) {
      config.defaultCondition = JSON.parse(tableConfig.defaultCondition)
    }
    if (tableConfig.defaultSort && isEmpty(props.defaultSortColumn)) {
      config.defaultSort = JSON.parse(tableConfig.defaultSort)
    }

    let promiseList = []
    // 第一位是标题栏
    const customerColumns = db.reflectToPrimaryKeyMap('portalColumn', await db.selectAll('portalColumn', 'order'))
    let order = 2
    for (let layout of tableConfig.columns) {
      const column = _.cloneDeep(defaultColumn)
      column.tableId = config.tableId
      column.title = layout.displayName
      column.dataIndex = layout.property
      column.dbField = layout.dbField
      column.key = layout.property
      column.fixed = layout.fixed === '1'
      column.fieldType = layout.fieldType
      column.referenceDict = layout.reference || layout.entity
      column.referenceEntityField = layout.entityField
      column.contentAlign = layout.align
      if (layout.filterAble === '1' && !config.plain) {
        column.customFilterDropdown = true
        column.onFilterDropdownOpenChange = onFilterDropdownOpenChange
        advancedCondition.columnArray.push(column)
      }
      column.sorter = layout.sortAble === '1' && !config.plain
      // 列宽 = 配置宽度(缺省 140) 与 表头腿(标题按 \n 拆行取最宽行 + 排序/列搜索图标带) 取大;
      // 表头腿建列时算足——空表不走 parse 运行期撑宽, 不算则空表表头没人撑; width=0 表示弹性列, 只落 minWidth
      if (layout.width !== 0) {
        column.width = Math.max(layout.width || 140, headerColumnWidth(column))
      } else {
        column.minWidth = Math.max(140, headerColumnWidth(column))
      }
      if (layout.summaryAble === '1') {
        summaryColumns.push(layout.property)
        column.summary = true
      }
      column.addShow = layout.addShow === '1'
      if (config.addModalAble && column.addShow) config.addModalAble = column.addShow
      column.editShow = layout.editShow === '1'
      if (config.editModalAble && column.editShow) config.editModalAble = column.editShow
      column.checked = layout.show === '1'
      column.displayGroupName = layout.displayGroupName
      column.detailShow = layout.detailShow === '1'
      column.detailSize = layout.detailSize
      column.detailPadding = layout.detailPadding
      column.addSize = layout.addSize
      column.addPadding = layout.addPadding
      column.addDisabled = layout.addDisabled === '1'
      column.editSize = layout.editSize
      column.editPadding = layout.editPadding
      column.editDisabled = layout.editDisabled === '1'
      // 单元格编辑模式
      if (layout.editAble !== '1') {
        column.editable = layout.editAble
      }
      // 提示有默认值配置
      if (layout.tooltip !== '1') {
        column.tooltip = false
      }
      column.required = layout.required === '1'
      column.min = layout.min
      column.max = layout.max
      column.defaultValue = layout.defaultValue
      if (isNotEmpty(column.referenceDict)) {
        if (column.fieldType === FIELD_TYPE.SELECT ||
          column.fieldType === FIELD_TYPE.TREE ||
          column.fieldType === FIELD_TYPE.SELECT_MULTI_IN_ONE ||
          column.fieldType === FIELD_TYPE.TREE_MULTI_IN_ONE) {
          dictColumnArray.push(column)
          let promise
          if (column.fieldType === FIELD_TYPE.SELECT ||
            column.fieldType === FIELD_TYPE.SELECT_MULTI_IN_ONE) {
            promise = dict.getDict(column.referenceDict).then((data: any) => column.referenceDictOption = data)
          } else {
            promise = treeDict.getTree(column.referenceDict).then((data: any) => column.referenceDictOption = data)
          }
          promiseList.push(promise)
        } else {
          column.entityCondition = JSON.parse(layout.entityCondition)
        }
      }
      if (column.dataIndex === config.nameKey) {
        titleColumn = column
      }

      if (layout.enable === '1' && (!isNotEmpty(props.selectColumnList) || (props.selectColumnList ?? []).includes(layout.property))) {
        // 本地库同步
        syncLocalDb(column, customerColumns, order++)
        columnArray.value.push(column)
        if (isEmpty(columnDisplayMap.value.get(column.displayGroupName))) {
          columnDisplayMap.value.set(column.displayGroupName, [])
        }
        columnDisplayMap.value.get(column.displayGroupName)?.push(column)
      }
      columnRaw.set(column.dataIndex, _.cloneDeep(column))
    }
    columnArray.value.sort((a, b) => a.order - b.order)

    // 外部动态列(透视报表等): 整体替换 sys_portal_column 解析出的列
    if (isNotEmpty(props.customColumns)) {
      columnArray.value.length = 0
      columnDisplayMap.value.clear()
      columnRaw.clear()
      let customOrder = 2
      // 多级表头: 递归注册分组列下的叶子列(壳列无 dataIndex, 不进 columnRaw/displayMap)
      const registerLeafColumns = (cols: Array<ColumnType>) => {
        for (const col of cols || []) {
          if (col.children && col.children.length) {
            registerLeafColumns(col.children)
          } else {
            columnRaw.set(col.dataIndex, _.cloneDeep(col))
          }
        }
      }
      for (let custom of props.customColumns!) {
        const column = _.merge(_.cloneDeep(defaultColumn), custom) as ColumnType
        column.tableId = config.tableId
        column.checked = true
        column.order = custom.order || customOrder
        customOrder++
        columnArray.value.push(column)
        if (column.children && column.children.length) {
          registerLeafColumns(column.children)
        } else {
          if (isEmpty(columnDisplayMap.value.get(column.displayGroupName))) {
            columnDisplayMap.value.set(column.displayGroupName, [])
          }
          columnDisplayMap.value.get(column.displayGroupName)?.push(column)
          columnRaw.set(column.dataIndex, _.cloneDeep(column))
        }
      }
      columnArray.value.sort((a, b) => a.order - b.order)
      // 外部动态列(透视报表)自带 filterAble 时装漏斗：上面的 layout 循环只覆盖 sys_portal_column
      // 配置的列，且数据模式(config.plain)下整体跳过，而透视正是数据模式
      const enableLeafFilter = (cols: Array<ColumnType>) => cols.forEach((col) => {
        if (col.children?.length) {
          enableLeafFilter(col.children)
        } else if (col.filterAble) {
          col.customFilterDropdown = true
          col.onFilterDropdownOpenChange = onFilterDropdownOpenChange
        }
      })
      enableLeafFilter(columnArray.value)
      // 🔍 临时诊断(锁定方向排查): Portal 装载外部动态列后的 fixed 取值, 控制台按 [pivot-lock] 过滤; 排查完移除
      console.log('[pivot-lock] Portal 列', JSON.parse(JSON.stringify(columnArray.value.map(c => ({
        key: c.dataIndex ?? c.title,
        fixed: c.fixed,
        children: c.children?.map(k => ({ key: k.dataIndex ?? k.title, fixed: k.fixed })),
      })))))
    }

    if (config.rowKey === AUTO_UUID_ROW_KEY) {
      config.readOnly = true
      if (isNotEmpty(slots.action)) {
        const actionWidth = Number(props.actionWidth) ? Number(props.actionWidth) : actionColumn.width
        actionColumn.width = actionWidth
        columnArray.value.push(actionColumn)
        columnRaw.set(actionColumn.dataIndex, _.cloneDeep(actionColumn))
      }
    } else {
      if (Number(props.actionWidth) > 0) {
        const actionWidth = Number(props.actionWidth) ? Number(props.actionWidth) : actionColumn.width
        actionColumn.width = actionWidth
        columnArray.value.push(actionColumn)
        columnRaw.set(actionColumn.dataIndex, _.cloneDeep(actionColumn))
      }
    }

    // 首列支持拖拽
    columnArray.value[0].rowDrag = (tableConfig.tableDrag === '1' && config.orderMode) || props.rowDragEnd !== undefined

    applyElasticColumn()

    // 关联配置
    if (isNotEmpty(tableConfig.associates) && isEmpty(bindTabs.value)) {
      for (let associate of tableConfig.associates) {
        const bind: PortalBindType = {} as PortalBindType
        bind.title = associate.title
        bind.tableId = associate.bindPortalName
        bind.bindType = associate.bindType
        if (isNotEmpty(associate.attachCondition)) {
          console.log(associate.attachCondition)
          bind.defaultAdvancedCondition = JSON.parse(associate.attachCondition)
        }
        bind.defaultSortColumn = [{
          property: associate.bindSortProperty,
          type: associate.bindSortType
        }]
        bind.treeMode = associate.treeMode === '1'
        bind.checkStrictly = associate.treeCheckStrict === '1'
        bind.bindFieldProperty = associate.bindProperty
        bindTabs.value.push(bind)
      }
    }
    console.log('init finish')
    config.key = config.key + 1
    console.debug(config, columnArray.value, columns.value, bindTabs.value)
    emit('configLoaded', config, columnArray.value, columns.value, bindTabs.value)
    // 等字典选项全部挂到列上后，再 bump 面板 tick（否则面板字段的字典下拉拿到空选项、只显示原始编码）
    return await Promise.all(promiseList).then((r) => {
      panelDictTick.value++
      return r
    })
  })
}

const syncLocalDb = (column: ColumnType, customerColumns: Map<any, any>, order: number) => {
  if (customerColumns) {
    const customerColumn = customerColumns.get(db.getPrimaryKey('portalColumn', column))
    if (customerColumn) {
      column.order = customerColumn.order
      column.checked = customerColumn.checked
    } else {
      column.order = customerColumns.size + order
    }
  } else {
    column.order = order
  }
}
const queryTreeData = async () => {
  // 外部组件调用queryData接口 尚未完成初始化
  if (config.url) {
    await getTreeData(config.url, queryCondition(), config.baseDomain).then(res => {
      treeData.value = res.payload || []
      isNotEmpty(treeData.value) && props.showTree && showTreeMenu(true)
    })
  }
}
//endregion

// 渲染列集合变化(列显示勾选、外部列重算)时重选弹性列, 否则被隐藏的弹性列会让表格不再铺满
watch(columns, () => applyElasticColumn())

onMounted(() => {
  window.addEventListener('resize', _updateTableSize)
  bus.on(PORTAL_RESIZE, _updateTableSize)
  init().then(data => initData(data))
  // 表格高度取 root.offsetHeight−bias，挂载瞬间若宿主尚在过渡动画（弹窗 zoom）中会量到垃圾值
  // 且再无 resize 事件校正。观察父容器（高度由 CSS 确定、不随表格内容变化，不构成测量反馈环），
  // 过渡结束/宿主尺寸变化后自动重测。
  let parentRo: ResizeObserver | null = null
  if (root.value?.parentElement && typeof ResizeObserver !== 'undefined') {
    parentRo = new ResizeObserver(() => _updateTableSize())
    parentRo.observe(root.value.parentElement)
    onUnmounted(() => parentRo?.disconnect())
  }
})
watch(() => props.tableId, value => {
  config.tableId = value
  refresh()
})

// 数据模式: 外部数据变化(透视聚合查询等)时重新装载表格数据
watch(() => props.data, (newData) => {
  if (config.plain && initFinished) {
    config.total = newData ? newData.length : 0
    initData(newData || [])
  }
})

// 数据模式: 同步更新汇总行数据
watch(() => props.summaryData, (newSummary) => {
  if (isNotEmpty(newSummary)) {
    dataSummary.value = newSummary!
  }
}, { deep: true })

// 监听 advanceCondition 变化（左侧点击切换时 PortalBindTab 更新查询条件）
watch(() => props.advanceCondition, (newVal, oldVal) => {
  if (!initFinished) return
  if (newVal !== oldVal) {
    queryData()
  }
})

// 监听 selectColumnCondition 变化，重新查询数据
watch(() => props.selectColumnCondition, (newVal, oldVal) => {
  if (!initFinished) return
  if (newVal !== oldVal) {
    queryData()
  }
}, { deep: true })

// 监听 readOnly 属性变化
watch(() => props.readOnly, (newVal, oldVal) => {
  if (newVal !== oldVal) {
    config.readOnly = newVal
  }
})

// 监听分页属性变化，仅在初始化完成后生效
watch(
  [() => props.pageSize, () => props.currentPage],
  ([newPageSize, newCurrentPage], [oldPageSize, oldCurrentPage]) => {
    if (!initFinished) return
    let changed = false
    if (newPageSize !== oldPageSize) {
      config.pageSize = newPageSize
      changed = true
    }
    if (newCurrentPage !== oldCurrentPage) {
      config.currentPage = newCurrentPage
      changed = true
    }
    if (changed) {
      queryData()
    }
  }
)

watch(
  () => [columnDisplayCustom.value, columnArray.value],
  () => {
    columnArray.value.forEach((column: ColumnType) => {
      column.title = columnDisplayCustom.value.get(column.dataIndex) || columnRaw.get(column.dataIndex)?.title || column.title
    })
  },
  {
    deep: true
  }
)
watch(
  () => [hideAdd.value, hideEdit.value, hideDelete.value, hideDetail.value, hideRefresh.value, hideImport.value, hideExport.value],
  () => {
    config.hideRefresh = hideRefresh.value
    config.addModalAble = !hideAdd.value
    config.deleteAble = !hideDelete.value
    config.detailAble = !hideDetail.value
    config.editModalAble = !hideEdit.value
    config.importAble = !hideImport.value
    config.exportAble = !hideExport.value
  }
)
onUnmounted(() => {
  dataSource.value.length = 0
  parsedDataSource.value.length = 0
  dataSourceMap.value.clear()
  dataSummary.value = {}
  summaryColumns.length = 0
  modifyCellMap.clear()
  treeData.value.length = 0
  columnArray.value.length = 0
  columnDisplayMap.value.clear()
  columnRaw.clear()
  dictColumnArray.length = 0
  titleColumn = {} as ColumnType
  window.removeEventListener('resize', _updateTableSize)
  bus.off(PORTAL_RESIZE)
})

// 清空所有列筛选并重置分页到第一页
const clearAllFilters = () => {
  // 收集所有列的 dataIndex
  columns.value.forEach((column: ColumnType) => {
    if (column.dataIndex) {
      clearFilterColumns.add(column.dataIndex as string)
    }
  })
  // 清空查询条件
  queryConditionMap.clear()
  // 重置分页到第一页
  config.currentPage = 1
  // 重新查询数据
  queryData()
}

// 获取用户设置的筛选条件
const getUserFilterConditions = () => {
  return queryConditionMap
}

defineExpose({
  queryData,
  whenReady,
  getExportPayload,
  queryTreeData,
  queryCondition,
  getRowSelection,
  getConfig,
  getData,
  handleMenuContextAdd,
  handleMenuContextModify,
  handleMenuContextDelete,
  addRow,
  openUploadModal,
  clearAllFilters,
  getUserFilterConditions
})
</script>
<style lang="less" scoped>
// 筛选面板（顶部模式）：与工具栏同左右边距，浅色条
.portal-filter-panel-top-wrap {
  margin: 0 20px 6px 15px;
  border-radius: 8px;
  background: var(--bg-hover, #f5f7fa);
}
// 🔴 左侧 grid 的摆放规则不能写在 scoped 块——portal-button-space 是多根子组件
// （button区 + 高级搜索弹窗），其根元素拿不到父 scope id，scoped 选择器匹配不上。
// 已移至文末非 scoped 块。
// ============ 全局动画关键帧 ============
@keyframes fadeSlideIn {
  from {
    opacity: 0;
    transform: translateY(10px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

@keyframes fadeIn {
  from { opacity: 0; }
  to { opacity: 1; }
}

@keyframes shimmerMove {
  0% { background-position: -200% 0; }
  100% { background-position: 200% 0; }
}

@keyframes breatheShadow {
  0%, 100% { box-shadow: var(--shadow-card); }
  50% { box-shadow: var(--shadow-card-hover); }
}
// =====================================

// 主要容器样式
.portal-tree-wrapper {
  background: linear-gradient(145deg, var(--bg-elevated), var(--bg-hover));
  border: 1px solid var(--border-subtle);
  border-radius: 12px;
  box-sizing: border-box;
  overflow: auto;
  height: calc(100vh - 200px);
  box-shadow: var(--shadow-sm);
  transition: box-shadow 0.3s cubic-bezier(0.4, 0, 0.2, 1);

  &:hover {
    box-shadow: var(--shadow-md);
  }
}

.portal-tree-bind-wrapper {
  background: linear-gradient(145deg, var(--bg-elevated), var(--bg-hover));
  border: 1px solid var(--border-subtle);
  border-radius: 12px;
  box-sizing: border-box;
  overflow: auto;
  height: calc(100vh - 150px);
  box-shadow: var(--shadow-md);
  margin: 10px 15px;
  transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);

  &:hover {
    transform: translateY(-1px);
    box-shadow: var(--shadow-lg);
  }
}

.root {
  height: calc(100% - 70px);
  display: flex;
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif;
  animation: fadeSlideIn 0.5s ease-out;

  .menu-tree {
    width: 280px;
    background: linear-gradient(145deg, var(--bg-elevated), var(--bg-hover));
    border: 1px solid var(--border-subtle);
    border-radius: var(--radius-xl);
    box-shadow: var(--shadow-md);
    margin: 5px 0 5px 15px;
    position: relative;
    overflow: hidden;
    transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);

    &:hover {
      transform: translateY(-1px);
      box-shadow: var(--shadow-lg);
    }

    .no-data {
      width: 100%;
      font-size: 16px;
      font-weight: 500;
      text-align: center;
      color: var(--text-secondary);
      padding: 40px 20px;
      letter-spacing: 0.5px;
    }

    .menu-category {
      font-size: 20px;
      font-weight: 600;
      text-align: center;
      padding: 16px 0;
      color: var(--text-primary);
      background: linear-gradient(90deg, var(--bg-hover) 0%, var(--bg-active) 100%);
      border-bottom: 2px solid var(--border-subtle);
      letter-spacing: 0.5px;
    }
  }

  .portal-button-space {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin: 8px 20px 8px 15px;
    padding: 12px 16px;
    background: var(--card-gradient);
    border: 1px solid var(--border-subtle);
    border-radius: var(--radius-lg);
    box-shadow: var(--shadow-card);
    animation: fadeSlideIn 0.4s ease-out 0.08s both;
  }

  .portal-table-space {
    position: relative;
    height: calc(100% - 70px);
    width: 100%;
    padding: 0 15px;

    .portal-table {
      position: absolute;
      left: 50%;
      transform: translateX(-50%);
      width: 99%;
      background: var(--card-gradient);
      border-radius: var(--radius-xl);
      overflow: hidden;
      box-shadow: var(--shadow-card);
      border: 1px solid var(--border-subtle);
      animation: fadeIn 0.5s ease-out 0.15s both;

      // 顶部装饰线 —— 流光渐变色带
      &::before {
        content: '';
        position: absolute;
        top: 0;
        left: 0;
        right: 0;
        height: 3px;
        background: linear-gradient(90deg, var(--accent-soft) 0%, var(--accent) 30%, var(--accent-light) 50%, var(--accent) 70%, var(--accent-soft) 100%);
        background-size: 200% 100%;
        animation: shimmerMove 6s ease-in-out infinite;
        z-index: 10;
        pointer-events: none;
      }
    }
  }
}

// 分页样式优化
.pagination {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 16px 24px;
  background: var(--card-gradient);
  border-top: 1px solid var(--border-subtle);
  border-radius: 0 0 var(--radius-xl) var(--radius-xl);
  position: relative;
  animation: fadeSlideIn 0.4s ease-out 0.2s both;

  // 顶部分隔色带
  &::before {
    content: '';
    position: absolute;
    top: -1px;
    left: 0;
    right: 0;
    height: 1px;
    background: var(--card-accent-top);
    opacity: 0.4;
    pointer-events: none;
  }
}

// 表格主体样式
:deep(.surely-table-body-viewport-container) {
  min-height: 350px !important;
  background: var(--bg-elevated);
}

// 几何实测模式(显式传 heightBias)：表体高度由 fitTableHeightToRoot 按容器实高给出，
// 不能再被 350 下限顶出容器，否则矮窗口下分页器被裁
.root-fit-height :deep(.surely-table-body-viewport-container) {
  min-height: 0 !important;
}

:deep(.surely-table-cell > .surely-table-cell-edit-wrapper > .surely-table-cell-edit-inner) {
  padding: 0 !important;
}

// 表头样式优化
.table-title-cell {
  display: flex;
  font-weight: 600;
  flex-direction: column;
  justify-content: center;
  color: var(--text-primary);
  font-size: 14px;
  letter-spacing: 0.3px;
}

:deep(.surely-table-header-cell) {
  font-weight: 600;
  background: var(--card-gradient-header) !important;
  color: var(--text-primary) !important;
  border-bottom: 1px solid var(--border-subtle) !important;
  font-size: 14px;
  letter-spacing: 0.3px;
  text-align: center;
  box-shadow: var(--shadow-card);
  position: relative;

  // 底部细线分隔
  &::after {
    content: '';
    position: absolute;
    bottom: -1px;
    left: 0;
    right: 0;
    height: 1px;
    background: var(--card-accent-top);
    opacity: 0.3;
    pointer-events: none;
  }

  // 移除动画效果，保持静态样式
  &:hover {
    background: var(--card-gradient-header) !important;
    transform: none;
    box-shadow: var(--shadow-card);
  }
}

// 单元格样式
:deep(.surely-table-cell) {
  font-size: 14px;
  color: var(--text-primary);
  border-right: 1px solid var(--border-subtle);
  transition: all 0.2s ease;
}

// 自定义展开图标样式
:deep(.custom-expand-icon) {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 18px;
  height: 18px;
  line-height: 16px;
  background: var(--bg-elevated);
  border: 1px solid var(--border-hover);
  border-radius: var(--radius-sm);
  color: var(--accent);
  font-size: 16px;
  font-weight: 400;
  cursor: pointer !important;
  transition: all 0.2s ease;
  user-select: none;
  padding: 0;
  margin: 0;
  box-sizing: border-box;
  text-align: center;
  vertical-align: middle;

  &:hover {
    border-color: var(--accent);
    box-shadow: 0 0 0 2px var(--accent-soft);
  }

  // 展开状态（减号）
  &.custom-expand-icon-expanded {
    color: var(--accent);
  }

  // 折叠状态（加号）
  &.custom-expand-icon-collapsed {
    color: var(--accent);
  }
}

// 过滤器样式
.filter-active {
  color: var(--accent) !important;
  opacity: 1 !important;
  font-weight: 600;
}

// 弹出菜单样式优化
.menu-popup-container {
  background: var(--bg-elevated);
  border: 1px solid var(--border-hover);
  border-radius: var(--radius-md);
  box-shadow: var(--shadow-md);
  width: fit-content !important;
  min-width: 200px;
  max-height: 320px;
  overflow-y: auto;
  padding: 6px 0;
  backdrop-filter: blur(8px);

  // 微妙的立体感
  &::before {
    content: '';
    position: absolute;
    top: 0;
    left: 0;
    right: 0;
    height: 1px;
    background: linear-gradient(90deg, transparent, var(--bg-hover), transparent);
    opacity: 0.6;
  }

  // 滚动条优化
  &::-webkit-scrollbar {
    width: 6px;
  }

  &::-webkit-scrollbar-track {
    background: transparent;
  }

  &::-webkit-scrollbar-thumb {
    background: var(--text-tertiary);
    border-radius: 3px;

    &:hover {
      background: var(--text-secondary);
    }
  }
}

:deep(.surely-table-popup-container-inner) {
  width: 600px;
  height: 420px;
  border-radius: 12px;
  overflow: hidden;
}

:deep(.surely-table-popup-container) {
  background-color: transparent !important;
  border: none !important;
  box-shadow: none !important;
}

.menu-popup {
  width: 100%;
  margin: 0;
  padding: 0;
  list-style: none;

  .menu-popup-item {
    width: 100%;
    padding: 10px 16px;
    font-size: 14px;
    color: var(--text-primary);
    font-weight: 500;
    line-height: 1.4;
    transition: all 0.2s cubic-bezier(0.4, 0, 0.2, 1);
    border-radius: 0;
    margin: 0;
    border-bottom: 1px solid var(--border-subtle);
    position: relative;

    // 首个项目的特殊样式
    &:first-child {
      border-top-left-radius: 5px;
      border-top-right-radius: 5px;
    }

    // 最后一个项目的特殊样式
    &:last-child {
      border-bottom: none;
      border-bottom-left-radius: 5px;
      border-bottom-right-radius: 5px;
    }

    &:hover {
      background: var(--bg-hover);
      color: var(--accent);
      transform: none;

      // 微妙的左侧标识
      &::before {
        content: '';
        position: absolute;
        left: 0;
        top: 0;
        bottom: 0;
        width: 3px;
        background: var(--accent);
        opacity: 0.6;
        transition: all 0.2s ease;
      }
    }

    &.disabled {
      color: var(--text-tertiary);
      cursor: not-allowed;
      opacity: 0.5;

      &:hover {
        background: transparent;
        color: var(--text-tertiary);

        &::before {
          display: none;
        }
      }
    }

    // 复选框和按钮的对齐优化
    .ant-checkbox {
      margin-right: 8px;

      .ant-checkbox-inner {
        border-color: var(--border-hover);

        &:hover {
          border-color: var(--accent);
        }
      }
    }

    .ant-btn {
      box-shadow: var(--shadow-sm);
      border-color: var(--border-hover);

      &:hover {
        border-color: var(--accent);
        color: var(--accent);
      }
    }
  }
}

.surely-table-cell > .surely-table-cell-edit-wrapper > .surely-table-cell-edit-inner {
  padding: 4px !important;
  border-radius: var(--radius-sm);
  border: 1px solid var(--border-hover);
  transition: all 0.2s ease;

  &:focus-within {
    border-color: var(--accent);
    box-shadow: 0 0 0 3px var(--accent-soft);
  }
}

// 列表模式激活样式
.activate-item {
  background: linear-gradient(135deg, var(--accent-soft), var(--accent-mid)) !important;
  border-right: 4px solid var(--accent);
  box-shadow: var(--shadow-glow);
  transform: translateY(-1px);
  transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
}

// 滚动条美化
:deep(::-webkit-scrollbar) {
  width: 8px;
  height: 8px;
}

:deep(::-webkit-scrollbar-track) {
  background: var(--bg-hover);
  border-radius: var(--radius-sm);
}

:deep(::-webkit-scrollbar-thumb) {
  background: linear-gradient(135deg, var(--text-tertiary), var(--text-secondary));
  border-radius: var(--radius-sm);
  transition: all 0.2s ease;

  &:hover {
    background: linear-gradient(135deg, var(--text-secondary), var(--text-primary));
  }
}

// 加载状态美化
:deep(.ant-spin-container) {
  border-radius: 12px;
  overflow: hidden;
}

:deep(.ant-spin) {
  background: transparent;
  border-radius: var(--radius-xl);
}

// 空状态样式
:deep(.ant-empty) {
  padding: 40px 20px;

  .ant-empty-description {
    color: var(--text-secondary);
    font-size: 14px;
  }
}

</style>

<style lang="less">
// ============ surely-vue/table 全局样式覆盖 ============
// 必须放在非 scoped 块中，否则 scoped [data-v-xxx] 无法匹配库渲染的元素

// 表头列宽与数据行同源: 库把表头 table 内联成 width:100%, 容器比列宽合计宽时浏览器会把多余宽度按比例摊到各列,
// 而数据行/汇总行是定宽 div 不摊 ⇒ 竖线错位。max-content 让表头按 colgroup 的列宽出宽
// (配了 width 的列取配置值, 自动填充列取库算出的值, 两种都与数据行同一份数字)
.portal-header-fixed-width .surely-table-header table {
  width: max-content !important;
}

// 表头/表体竖线对齐通病·浅色同款（2026-12-10）：dark.css 给 .dark-content-layout 的两条几何规则
// 此前只覆盖深色族，浅色 Portal 表格同病——这里对全部 Portal 表格补齐（深色重复无害）：
// ① 表体纵向滚动条实宽钉 15px：库按 +15px 预留表体窗，Win 流式滚动条实宽约 8px ⇒ 表体比表头宽数 px，
//    满滚动时竖线剪切错位；② 表头格 overflow:hidden 裁掉列宽手柄右伸出界的半截（撑大表头 scrollWidth）。
.portal-table-space .surely-table-body-viewport-container::-webkit-scrollbar {
  width: 15px;
}

.portal-table-space .surely-table-header-cell {
  overflow: hidden;
}

.surely-table-wrapper {
  // 包装容器也需要设置变量，因为 footer/title 与 .surely-table 同级
  --surely-table-bg: var(--bg-elevated);
  --surely-table-background-color: var(--bg-hover);
  --surely-table-text-color: var(--text-primary);
  --surely-table-border-color: var(--border-subtle);
  --surely-table-border-color-base: var(--border-hover);
}

.surely-table-footer {
  background: var(--card-gradient);
  color: var(--text-primary);
  border-top: 1px solid var(--border-subtle);
}

.surely-table {
  background: var(--card-gradient);
  border-radius: var(--radius-md);

  --surely-table-bg: var(--bg-elevated);
  --surely-table-row-bg: var(--bg-elevated);
  --surely-table-component-background: var(--bg-elevated);
  --surely-table-background-color: var(--bg-hover);
  --surely-table-row-hover-bg: var(--bg-active);
  --surely-table-expanded-row-bg: var(--bg-hover);
  --surely-table-background-color-selected: var(--accent-soft);
  --surely-table-background-color-summary: var(--bg-hover);
  --surely-table-border-color: var(--border-subtle);
  --surely-table-border-color-base: var(--border-hover);
  --surely-table-text-color: var(--text-primary);
  --surely-table-text-color-secondary: var(--text-secondary);
  --surely-table-header-color: var(--text-primary);
  --surely-table-header-sort-bg: var(--bg-active);
  --surely-table-body-sort-bg: var(--bg-hover);
  --surely-table-header-cell-split-color: var(--border-subtle);
  --surely-table-header-icon-color: var(--text-tertiary);
  --surely-table-header-icon-color-hover: var(--text-secondary);
  --surely-table-header-filter-active-bg: var(--accent-soft);
  --surely-table-header-sort-active-bg: var(--bg-active);
  --surely-table-header-drag-bg: var(--bg-active);
  --surely-table-disabled-color: var(--text-tertiary);
  --surely-table-disabled-bg: var(--bg-hover);

  .surely-table-row-even,
  tbody tr.surely-table-row-even,
  .surely-table-body .surely-table-row-even {
    background-color: var(--accent-subtle) !important;
  }

  .surely-table-row-odd,
  tbody tr.surely-table-row-odd,
  .surely-table-body .surely-table-row-odd {
    background-color: var(--bg-elevated) !important;
  }

  .surely-table-row-even:hover,
  tbody tr.surely-table-row-even:hover,
  .surely-table-body .surely-table-row-even:hover,
  .surely-table-row-odd:hover,
  tbody tr.surely-table-row-odd:hover,
  .surely-table-body .surely-table-row-odd:hover {
    background-color: var(--accent-soft) !important;
    transform: translateY(-1px);
    box-shadow:
      0 1px 4px rgba(0, 0, 0, 0.06),
      0 0 12px var(--accent-glow);
    transition: background-color 0.15s ease, transform 0.15s ease, box-shadow 0.15s ease;
  }

  // ============ 锁定列（fixed column）背景修正 ============
  // surely-vue/table 的锁定列容器 .surely-table-fix-left/right 默认无背景，
  // 滚动内容会从透明容器下方透出，造成字体重叠。
  // 必须给容器和 cell 都设置不透明背景。

  .surely-table-fix-left,
  .surely-table-fix-right {
    background: var(--bg-elevated, #ffffff) !important;
  }

  // 表头区域的固定列容器需要与表头背景一致
  .surely-table-header-container .surely-table-fix-left,
  .surely-table-header-container .surely-table-fix-right {
    background: var(--bg-hover, #f0f0f0) !important;
  }

  // 固定表头 cell 背景修正：原始 --card-gradient-header 包含半透明色，
  // 滚动时其他表头 cell 会从固定表头 cell 下方透出。
  // 用 color-mix 将半透明渐变色转为不透明等效色，保持视觉一致。
  .surely-table-header-cell.surely-table-cell-fix-left,
  .surely-table-header-cell.surely-table-cell-fix-right,
  .surely-table-header-cell.surely-table-cell-fix-left-last {
    background: linear-gradient(
      135deg,
      color-mix(in srgb, var(--accent, #4f6cf7) 8%, var(--bg-elevated, #ffffff)),
      var(--bg-hover, #ececf0)
    ) !important;
  }
}

// ============ 表头降噪（better-ui ①）：图标淡显常驻，hover 增强聚焦，生效高亮带角标 ============
// 不用 opacity:0 藏图标——占位仍在，每列头恒定空一块（留白洞）；改「淡显」：占位可见但不吵
// menuIcon/customFilterIcon 插槽用壳 span 承载 class（ant-design-vue 图标 inheritAttrs=false，icon 上绑 class 不可靠）
.portal-header-ctl {
  position: relative;
  display: inline-flex;
  align-items: center;
  opacity: 0.45;
  transition: opacity 0.15s ease-out;
}

// hover 表头：所悬列图标聚焦变实（含 th / surely 表头 cell / 表头容器三层命中兜底）
.portal-table-space th:hover .portal-header-ctl,
.portal-table-space .surely-table-header-cell:hover .portal-header-ctl,
.portal-table-space .surely-table-header-container:hover .portal-header-ctl,
.portal-table-space .surely-table-header:hover .portal-header-ctl {
  opacity: 1;
}

// 触屏无 hover：保持常显满透明度，不丢入口
@media (hover: none) {
  .portal-header-ctl {
    opacity: 1;
  }
}

// 生效筛选：颜色见 scoped .filter-active（蓝 + opacity 1 !important）；此处补值个数角标
// data-cnt 由模板 :data-cnt 绑定，0/无筛选时不渲染属性 → 角标不出现
.portal-header-ctl.filter-active[data-cnt]::after {
  content: attr(data-cnt);
  position: absolute;
  top: -7px;
  right: -9px;
  min-width: 14px;
  height: 14px;
  padding: 0 3px;
  border-radius: 999px;
  background: var(--accent, #1677ff);
  color: #fff;
  font-size: 9px;
  font-weight: 600;
  line-height: 14px;
  text-align: center;
  font-variant-numeric: tabular-nums;
  pointer-events: none;
}

// surely 内置排序箭头同规则（淡显常驻，hover 聚焦）；激活排序列（.surely-table-column-sort）常驻
.portal-table-space .surely-table-column-sorter {
  opacity: 0.45;
  transition: opacity 0.15s ease-out;
}

.portal-table-space th:hover .surely-table-column-sorter,
.portal-table-space .surely-table-header-cell:hover .surely-table-column-sorter,
.portal-table-space .surely-table-header-container:hover .surely-table-column-sorter,
.portal-table-space .surely-table-header:hover .surely-table-column-sorter,
.portal-table-space .surely-table-column-sort .surely-table-column-sorter {
  opacity: 1;
}

@media (hover: none) {
  .portal-table-space .surely-table-column-sorter {
    opacity: 1;
  }
}

// ============ 筛选面板：左侧模式 = 左右布局（aside 是 .root 直下子级，同 menu-tree 全高左栏） ============
// 必须放非 scoped 块：aside 是多根模板的子级，拿不到父 scope id。
// 左栏放筛选面板（panelInlineLeft 时出现）；顶栏模式下面板在 button 区（portal-filter-panel-top-wrap）。
// 视觉对齐 .menu-tree（渐变底+描边+圆角+投影），成为同一套「左栏」语言。
.portal-filter-left-col {
  width: 280px;
  flex-shrink: 0;
  display: flex;
  flex-direction: column;
  margin: 5px 0 5px 15px;
  background: linear-gradient(145deg, var(--bg-elevated), var(--bg-hover));
  border: 1px solid var(--border-subtle);
  border-radius: var(--radius-xl);
  box-shadow: var(--shadow-md);
  overflow: hidden;
}

.portal-filter-left-col .pfp {
  flex: 1;
  min-height: 0;
}
</style>
