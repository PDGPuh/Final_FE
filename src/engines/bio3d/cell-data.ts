export type BioLabCode = "BIO01" | "BIO02"

export interface BioOrganelleMetadata {
  structureId: string
  meshNodeId: string
  nameVi: string
  scientificName: string
  layerGroup: "Màng & Vỏ" | "Nhân & Di truyền" | "Năng lượng & Chuyển hóa" | "Nội màng & Vận chuyển"
  summaryVi: string
  functionVi: string
  isPlantUnique: boolean
  cameraPos: readonly [number, number, number]
  targetPos: readonly [number, number, number]
  colorHex: string
}

export interface BioQuizQuestion {
  questionId: string
  labCode: BioLabCode
  promptVi: string
  hintCategoryVi: string
  /** Authoritative answer key lives ONLY on server/mock grading evaluator; stripped before quiz delivery (BR13). */
  correctStructureId: string
  requiresExplanation?: boolean
  conceptId?: string
}

export interface BioCellAssetMetadata {
  labCode: BioLabCode
  assetVersion: string
  titleVi: string
  subtitleVi: string
  disclaimerVi: string
  fileSizeMb: number
  supportsCutaway: boolean
  fallbackDiagramPath: string
  structures: readonly BioOrganelleMetadata[]
}

const SHARED_EUKARYOTIC_ORGANELLES: readonly BioOrganelleMetadata[] = [
  {
    structureId: "NUC-01",
    meshNodeId: "mesh_nucleus",
    nameVi: "Nhân tế bào",
    scientificName: "Nucleus",
    layerGroup: "Nhân & Di truyền",
    summaryVi: "Trung tâm điều khiển chứa vật chất di truyền ADN và hạch nhân.",
    functionVi:
      "Lưu trữ thông tin di truyền, điều hòa phiên mã tổng hợp ARN và kiểm soát hoạt động sống của tế bào.",
    isPlantUnique: false,
    cameraPos: [0.15, 1.35, 3.1],
    targetPos: [0, 0.14, -0.1],
    colorHex: "#D98A2B",
  },
  {
    structureId: "MIT-02",
    meshNodeId: "mesh_mitochondria",
    nameVi: "Ti thể",
    scientificName: "Mitochondrion",
    layerGroup: "Năng lượng & Chuyển hóa",
    summaryVi: "Bào quan màng kép với màng trong gấp nếp tạo mào (cristae).",
    functionVi:
      "Thực hiện hô hấp tế bào hiếu khí, chuyển hóa năng lượng trong chất hữu cơ thành ATP cung cấp cho mọi hoạt động sống.",
    isPlantUnique: false,
    cameraPos: [2.25, 1.05, 2.35],
    targetPos: [0.98, 0.22, 0.38],
    colorHex: "#EA580C",
  },
  {
    structureId: "GOL-03",
    meshNodeId: "mesh_golgi",
    nameVi: "Bộ máy Golgi",
    scientificName: "Golgi apparatus",
    layerGroup: "Nội màng & Vận chuyển",
    summaryVi: "Hệ thống túi màng dẹt xếp chồng cạnh lưới nội chất.",
    functionVi:
      "Tiếp nhận, biến đổi, đóng gói và phân phối protein cùng lipid đến đúng vị trí trong hoặc ngoài tế bào.",
    isPlantUnique: false,
    cameraPos: [-2.15, 0.55, 2.35],
    targetPos: [-0.86, -0.26, 0.46],
    colorHex: "#D96B59",
  },
  {
    structureId: "ER-04",
    meshNodeId: "mesh_rough_er",
    nameVi: "Lưới nội chất hạt",
    scientificName: "Rough Endoplasmic Reticulum",
    layerGroup: "Nội màng & Vận chuyển",
    summaryVi: "Mạng lưới ống và túi dẹt bao quanh nhân, mặt ngoài đính dày ribosome.",
    functionVi:
      "Tổng hợp và gấp cuộn chuỗi polypeptide cho protein tiết, protein màng và enzyme của lysosome.",
    isPlantUnique: false,
    cameraPos: [1.65, 0.85, 2.45],
    targetPos: [0.42, -0.18, 0.28],
    colorHex: "#3D7EA6",
  },
  {
    structureId: "MEM-05",
    meshNodeId: "mesh_plasma_membrane",
    nameVi: "Màng sinh chất",
    scientificName: "Plasma Membrane",
    layerGroup: "Màng & Vỏ",
    summaryVi: "Lớp kép phospholipid khảm protein bao bọc toàn bộ tế bào chất.",
    functionVi:
      "Bảo vệ tế bào, kiểm soát trao đổi chất có chọn lọc và tiếp nhận tín hiệu từ môi trường ngoài.",
    isPlantUnique: false,
    cameraPos: [0.2, 1.85, 4.7],
    targetPos: [0, 0, 0],
    colorHex: "#146C43",
  },
]

const ANIMAL_ONLY_ORGANELLES: readonly BioOrganelleMetadata[] = [
  {
    structureId: "LYS-06",
    meshNodeId: "mesh_lysosome",
    nameVi: "Lysosome",
    scientificName: "Lysosome",
    layerGroup: "Nội màng & Vận chuyển",
    summaryVi: "Túi màng đơn chứa hệ enzyme thủy phân hoạt động ở môi trường axit.",
    functionVi:
      "Phân giải đại phân tử, bào quan già hỏng và tác nhân lạ xâm nhập vào tế bào động vật.",
    isPlantUnique: false,
    cameraPos: [1.55, -0.35, 2.65],
    targetPos: [0.58, -0.68, 0.52],
    colorHex: "#DF8948",
  },
]

const PLANT_SHARED_CAMERA_OVERRIDES: Partial<
  Record<
    string,
    {
      cameraPos: readonly [number, number, number]
      targetPos: readonly [number, number, number]
    }
  >
> = {
  "NUC-01": { cameraPos: [1.15, 1.45, 3.05], targetPos: [0.42, 0.24, -0.12] },
  "MIT-02": { cameraPos: [2.25, 0.45, 2.55], targetPos: [0.96, -0.34, 0.46] },
  "GOL-03": { cameraPos: [-1.45, 1.55, 2.65], targetPos: [-0.48, 0.56, 0.4] },
  "ER-04": { cameraPos: [1.75, 0.45, 2.35], targetPos: [0.38, -0.34, -0.28] },
  "MEM-05": { cameraPos: [0.35, 2.05, 5.65], targetPos: [0, 0.12, 0] },
}

const PLANT_UNIQUE_ORGANELLES: readonly BioOrganelleMetadata[] = [
  {
    structureId: "CW-01",
    meshNodeId: "mesh_cell_wall",
    nameVi: "Thành tế bào",
    scientificName: "Cell Wall (Cellulose)",
    layerGroup: "Màng & Vỏ",
    summaryVi: "Khung vỏ cứng cấu tạo chủ yếu từ sợi cellulose bao ngoài màng sinh chất.",
    functionVi:
      "Quy định hình dạng ổn định, nâng đỡ cơ học và bảo vệ tế bào thực vật không bị vỡ khi hút nước trương.",
    isPlantUnique: true,
    cameraPos: [0.35, 2.1, 5.75],
    targetPos: [0, 0.12, 0],
    colorHex: "#15803D",
  },
  {
    structureId: "CHL-02",
    meshNodeId: "mesh_chloroplast",
    nameVi: "Lục lạp",
    scientificName: "Chloroplast",
    layerGroup: "Năng lượng & Chuyển hóa",
    summaryVi: "Bào quan màng kép chứa hệ sắc tố diệp lục trên các hạt grana.",
    functionVi:
      "Hấp thụ quang năng để thực hiện quang hợp, tổng hợp chất hữu cơ từ CO₂ và H₂O cho tế bào thực vật.",
    isPlantUnique: true,
    cameraPos: [2.35, 1.15, 2.4],
    targetPos: [1.06, 0.36, 0.34],
    colorHex: "#16A34A",
  },
  {
    structureId: "VAC-03",
    meshNodeId: "mesh_central_vacuole",
    nameVi: "Không bào trung tâm",
    scientificName: "Central Vacuole",
    layerGroup: "Nội màng & Vận chuyển",
    summaryVi: "Túi dịch lớn chiếm tỷ lệ thể tích cao ở tế bào thực vật trưởng thành.",
    functionVi:
      "Dự trữ nước, ion khoáng, chất hòa tan và tạo sức trương giúp nâng đỡ mô thực vật.",
    isPlantUnique: true,
    cameraPos: [-2.05, 0.55, 2.85],
    targetPos: [-0.66, -0.14, 0.02],
    colorHex: "#0369A1",
  },
]

const PLANT_EUKARYOTIC_ORGANELLES: readonly BioOrganelleMetadata[] =
  SHARED_EUKARYOTIC_ORGANELLES.map((item) => {
    const override = PLANT_SHARED_CAMERA_OVERRIDES[item.structureId]
    return override ? { ...item, ...override } : item
  })

export const BIO_CELL_ASSETS: Record<BioLabCode, BioCellAssetMetadata> = {
  BIO01: {
    labCode: "BIO01",
    assetVersion: "bio01-animal-v1.0.0",
    titleVi: "Tế bào động vật (3D)",
    subtitleVi: "Eukaryotic Animal Cell — Mô hình mặt cắt tương tác",
    disclaimerVi:
      "Mô hình 3D được giản lược tỷ lệ hình học nhằm phục vụ trực quan hóa sư phạm; không tuyên bố đúng tỷ lệ giải phẫu siêu vi tuyệt đối.",
    fileSizeMb: 4.2,
    supportsCutaway: true,
    fallbackDiagramPath: "/assets/fallbacks/bio01-animal-cell.svg",
    structures: [...SHARED_EUKARYOTIC_ORGANELLES, ...ANIMAL_ONLY_ORGANELLES],
  },
  BIO02: {
    labCode: "BIO02",
    assetVersion: "bio02-plant-v1.0.0",
    titleVi: "Tế bào thực vật (3D)",
    subtitleVi: "Eukaryotic Plant Cell — Thành cellulose, lục lạp & không bào trung tâm",
    disclaimerVi:
      "Mô hình 3D được giản lược phục vụ phân biệt cấu trúc đặc trưng của tế bào thực vật và động vật; tham chiếu kiến thức sinh học tế bào cơ bản.",
    fileSizeMb: 4.8,
    supportsCutaway: true,
    fallbackDiagramPath: "/assets/fallbacks/bio02-plant-cell.svg",
    structures: [...PLANT_EUKARYOTIC_ORGANELLES, ...PLANT_UNIQUE_ORGANELLES],
  },
}

export const BIO_QUIZ_BANK: readonly BioQuizQuestion[] = [
  {
    questionId: "Q-BIO01-01",
    labCode: "BIO01",
    promptVi: "Chọn bào quan chịu trách nhiệm tổng hợp phần lớn ATP qua hô hấp tế bào hiếu khí.",
    hintCategoryVi: "Năng lượng & Chuyển hóa",
    correctStructureId: "MIT-02",
    requiresExplanation: true,
    conceptId: "BIO_MITOCHONDRIA_ATP",
  },
  {
    questionId: "Q-BIO01-02",
    labCode: "BIO01",
    promptVi: "Chọn cấu trúc chứa vật chất di truyền ADN và điều khiển hoạt động phiên mã.",
    hintCategoryVi: "Nhân & Di truyền",
    correctStructureId: "NUC-01",
  },
  {
    questionId: "Q-BIO01-03",
    labCode: "BIO01",
    promptVi: "Chọn bào quan đóng gói, biến đổi và phân phối protein sau khi nhận từ lưới nội chất.",
    hintCategoryVi: "Nội màng & Vận chuyển",
    correctStructureId: "GOL-03",
  },
  {
    questionId: "Q-BIO02-01",
    labCode: "BIO02",
    promptVi: "Chọn bào quan đặc trưng ở tế bào thực vật thực hiện quang hợp chuyển quang năng thành hóa năng.",
    hintCategoryVi: "Đặc trưng thực vật",
    correctStructureId: "CHL-02",
    requiresExplanation: true,
    conceptId: "BIO_PLANT_CHLOROPLAST",
  },
  {
    questionId: "Q-BIO02-02",
    labCode: "BIO02",
    promptVi: "Chọn lớp vỏ cellulose quy định hình dạng ổn định và bảo vệ tế bào thực vật.",
    hintCategoryVi: "Đặc trưng thực vật",
    correctStructureId: "CW-01",
  },
  {
    questionId: "Q-BIO02-03",
    labCode: "BIO02",
    promptVi: "Chọn cấu trúc dự trữ nước và tạo sức trương lớn ở tế bào thực vật trưởng thành.",
    hintCategoryVi: "Đặc trưng thực vật",
    correctStructureId: "VAC-03",
  },
]
