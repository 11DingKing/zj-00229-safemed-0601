<template>
  <div>
    <el-row :gutter="16" style="margin-bottom: 20px">
      <el-col :span="6">
        <div class="stat-card">
          <div class="icon" style="background: #dbeafe">
            <el-icon color="#1d4ed8"><Document /></el-icon>
          </div>
          <div class="info">
            <div class="value">{{ overview.total }}</div>
            <div class="label">事件总数</div>
          </div>
        </div>
      </el-col>
      <el-col :span="6">
        <div class="stat-card">
          <div class="icon" style="background: #fef3c7">
            <el-icon color="#d97706"><Clock /></el-icon>
          </div>
          <div class="info">
            <div class="value">{{ overview.pending }}</div>
            <div class="label">处置中</div>
          </div>
        </div>
      </el-col>
      <el-col :span="6">
        <div class="stat-card">
          <div class="icon" style="background: #d1fae5">
            <el-icon color="#059669"><CircleCheck /></el-icon>
          </div>
          <div class="info">
            <div class="value">{{ overview.closed }}</div>
            <div class="label">已结案</div>
          </div>
        </div>
      </el-col>
      <el-col :span="6">
        <div class="stat-card">
          <div class="icon" style="background: #ede9fe">
            <el-icon color="#7c3aed"><Timer /></el-icon>
          </div>
          <div class="info">
            <div class="value">{{ overview.avg_hours }}h</div>
            <div class="label">平均处置时长</div>
          </div>
        </div>
      </el-col>
    </el-row>

    <el-row :gutter="16">
      <el-col :span="12">
        <div class="detail-card">
          <h3 class="detail-section-title">按事件类型统计</h3>
          <el-table :data="byTypeData" stripe>
            <el-table-column prop="type_text" label="事件类型" width="140">
              <template #default="{ row }">
                <span :class="['type-tag', 'type-' + row.type]">{{
                  row.type_text
                }}</span>
              </template>
            </el-table-column>
            <el-table-column
              prop="count"
              label="发生数"
              width="100"
              align="center"
            />
            <el-table-column label="占比" width="120">
              <template #default="{ row }">
                <div style="display: flex; align-items: center; gap: 8px">
                  <el-progress
                    :percentage="getPercentage(row.count, totalCount)"
                    :stroke-width="8"
                    :show-text="false"
                    style="flex: 1"
                  />
                  <span
                    style="font-size: 12px; color: #6b7280; min-width: 40px"
                  >
                    {{ getPercentage(row.count, totalCount) }}%
                  </span>
                </div>
              </template>
            </el-table-column>
            <el-table-column
              prop="avg_hours"
              label="平均处置时长(h)"
              align="center"
            />
          </el-table>

          <div style="margin-top: 20px">
            <h4 style="font-size: 14px; color: #374151; margin-bottom: 12px">
              类型分布
            </h4>
            <div
              style="
                display: flex;
                align-items: flex-end;
                height: 180px;
                gap: 24px;
                padding: 0 20px;
              "
            >
              <div
                v-for="item in byTypeData"
                :key="item.type"
                style="
                  flex: 1;
                  display: flex;
                  flex-direction: column;
                  align-items: center;
                  gap: 8px;
                "
              >
                <div
                  :style="{
                    height: getBarHeight(item.count, maxTypeCount) + 'px',
                    width: '100%',
                    background: getTypeColor(item.type),
                    borderRadius: '4px 4px 0 0',
                  }"
                ></div>
                <span style="font-size: 12px; color: #6b7280">{{
                  item.type_text
                }}</span>
                <span
                  style="font-size: 13px; font-weight: 600; color: #1f2937"
                  >{{ item.count }}</span
                >
              </div>
            </div>
          </div>
        </div>
      </el-col>

      <el-col :span="12">
        <div class="detail-card">
          <h3 class="detail-section-title">按医院统计</h3>
          <el-table :data="byHospitalData" stripe>
            <el-table-column prop="hospital" label="医院名称" />
            <el-table-column
              prop="count"
              label="发生数"
              width="100"
              align="center"
            />
            <el-table-column label="占比" width="140">
              <template #default="{ row }">
                <div style="display: flex; align-items: center; gap: 8px">
                  <el-progress
                    :percentage="getPercentage(row.count, totalCount)"
                    :stroke-width="8"
                    :show-text="false"
                    style="flex: 1"
                    status="success"
                  />
                  <span
                    style="font-size: 12px; color: #6b7280; min-width: 40px"
                  >
                    {{ getPercentage(row.count, totalCount) }}%
                  </span>
                </div>
              </template>
            </el-table-column>
            <el-table-column
              prop="avg_hours"
              label="平均处置时长(h)"
              width="120"
              align="center"
            />
          </el-table>

          <div style="margin-top: 20px">
            <h4 style="font-size: 14px; color: #374151; margin-bottom: 12px">
              医院分布
            </h4>
            <div style="display: flex; flex-direction: column; gap: 12px">
              <div
                v-for="item in byHospitalData"
                :key="item.hospital"
                style="display: flex; align-items: center; gap: 12px"
              >
                <span
                  style="
                    width: 140px;
                    font-size: 13px;
                    color: #374151;
                    text-align: right;
                  "
                >
                  {{ item.hospital }}
                </span>
                <div
                  style="
                    flex: 1;
                    height: 24px;
                    background: #f3f4f6;
                    border-radius: 4px;
                    overflow: hidden;
                  "
                >
                  <div
                    :style="{
                      width: getPercentage(item.count, maxHospitalCount) + '%',
                      height: '100%',
                      background: 'linear-gradient(90deg, #3b82f6, #60a5fa)',
                    }"
                  ></div>
                </div>
                <span
                  style="
                    width: 60px;
                    font-size: 13px;
                    font-weight: 600;
                    color: #1f2937;
                  "
                >
                  {{ item.count }}件
                </span>
              </div>
            </div>
          </div>
        </div>
      </el-col>
    </el-row>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from "vue";
import api from "../utils/api";

const overview = ref({
  total: 0,
  pending: 0,
  critical: 0,
  closed: 0,
  avg_hours: 0,
});
const byTypeData = ref([]);
const byHospitalData = ref([]);

const totalCount = computed(() => overview.value.total);

const maxTypeCount = computed(() => {
  if (byTypeData.value.length === 0) return 1;
  return Math.max(...byTypeData.value.map((d) => d.count));
});

const maxHospitalCount = computed(() => {
  if (byHospitalData.value.length === 0) return 1;
  return Math.max(...byHospitalData.value.map((d) => d.count));
});

const getPercentage = (value, total) => {
  if (!total) return 0;
  return Math.round((value / total) * 100);
};

const getBarHeight = (value, max) => {
  if (!max) return 0;
  return Math.round((value / max) * 140);
};

const getTypeColor = (type) => {
  const colors = {
    violence: "#ef4444",
    gathering: "#f97316",
    online: "#3b82f6",
    threat: "#8b5cf6",
  };
  return colors[type] || "#6b7280";
};

const fetchOverview = () => {
  api.getStatsOverview().then((res) => {
    overview.value = res;
  });
};

const fetchByType = () => {
  api.getStatsByType().then((res) => {
    byTypeData.value = res;
  });
};

const fetchByHospital = () => {
  api.getStatsByHospital().then((res) => {
    byHospitalData.value = res;
  });
};

onMounted(() => {
  fetchOverview();
  fetchByType();
  fetchByHospital();
});
</script>
