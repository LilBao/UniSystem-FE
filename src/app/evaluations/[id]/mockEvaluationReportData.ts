export interface ReportEvidenceItem {
  id: string;
  label: string;
  page: number;
  section: string;
  quote: string;
  comment: string;
  type: 'positive' | 'warning' | 'issue';
}

export interface RubricCriterionMock {
  id: string;
  code: string;
  title: string;
  pillar: string;
  weight: number; // % (e.g., 10 for 10%)
  proposedScore: number; // 0 - 10
  maxScore: number;
  status: 'good' | 'review' | 'low';
  shortSummary: string;
  strengths: string[];
  weaknesses: string[];
  evidences: ReportEvidenceItem[];
}

export interface ReportPillarStat {
  id: string;
  name: string;
  shortName: string;
  chapters: string;
  pages: string;
  score: number;
  maxScore: number;
  weight: number;
  status: 'good' | 'review' | 'low';
  summary: string;
}

export interface DefenseQuestionItem {
  id: string;
  topic: string;
  relatedCriterionCode: string;
  page: number;
  section: string;
  question: string;
  expectedPoint: string;
}

export interface QuickJumpChapter {
  title: string;
  page: number;
  badge?: string;
}

export const MOCK_SUBMISSION_REPORT = {
  id: '2387a33f-cb2d-40ef-808b-291348cb17c9',
  projectName: 'Hệ thống Quản lý & Đặt vé Rạp chiếu phim (Cinema CMS)',
  courseName: 'Đồ án Tổng hợp Hướng CNPM - CO3013',
  semester: 'HK252 / HK261',
  groupName: 'Nhóm Đồ Án CMS',
  advisor: 'GVHD: Mai Đức Trung',
  submittedAt: '14/11/2026 · 14:20',
  submissionRound: 'Lần nộp 02',
  members: [
    { name: 'Nguyễn Văn Bảo', studentId: '2433037', role: 'Trưởng nhóm · Kiến trúc & Backend' },
    { name: 'Nguyễn Vũ Mai Anh', studentId: '2310133', role: 'Phân tích Nghiệp vụ & UI/UX' },
    { name: 'Mai Trịnh Thiên Ân', studentId: '2310182', role: 'Cơ sở dữ liệu & Kiểm thử' },
  ],
  pdfUrl: '/evaluations/pdf-stream',
  pdfFileName: 'Report_DATH_Group_2433037_2310133_2310182.pdf',
  pdfTotalPages: 36,
  pdfFileSize: '9.44 MB',
  sourceFileName: 'cinema-cms-source.zip',
  sourceFileSize: '18.2 MB (Spring Boot & React)',

  // Tổng quan 3 chỉ số sức khỏe của riêng bài nộp
  overallStats: {
    proposedTotalScore: 7.92,
    maxScore: 10,
    qualityRank: 'Khá – Tốt (Đạt chuẩn bảo vệ)',
    totalEvidencesFound: 24,
    criteriaGoodCount: 8,
    criteriaNeedReviewCount: 2,
    citationHealth: {
      verifiedCount: 9,
      totalCount: 11,
      SummaryText: '9/11 nguồn tham khảo tại Trang 36 đã định danh DOI/ISBN hợp lệ',
    },
    codeMatchHealth: {
      matchPercent: 88,
      summaryText: 'Khớp 88% kiến trúc phân tầng & API; 1 điểm cần làm rõ ở cơ chế khóa ghế',
    },
  },

  // 5 Mảng nội dung cốt lõi của riêng nhóm (dùng vẽ biểu đồ năng lực nội tại của báo cáo)
  pillars: [
    {
      id: 'pillar-1',
      name: 'Đặt vấn đề & Phân tích nghiệp vụ',
      shortName: 'Nghiệp vụ',
      chapters: 'Mục 1 – 4',
      pages: 'Trang 4 – 6',
      score: 8.6,
      maxScore: 10,
      weight: 15,
      status: 'good',
      summary: 'Xác định rõ bài toán As-Is / To-Be và phân nhóm 4 đối tượng người dùng rất mạch lạc.',
    },
    {
      id: 'pillar-2',
      name: 'Đặc tả Yêu cầu & Use-case',
      shortName: 'Use-case & Yêu cầu',
      chapters: 'Mục 6 – 8',
      pages: 'Trang 7 – 17',
      score: 8.5,
      maxScore: 10,
      weight: 25,
      status: 'good',
      summary: 'Kịch bản Use-case đầy đủ Normal/Exception flow và bảng Business Rules chặt chẽ.',
    },
    {
      id: 'pillar-3',
      name: 'Kiến trúc & Thiết kế chi tiết',
      shortName: 'Thiết kế & API',
      chapters: 'Mục 5 & Mục 9',
      pages: 'Trang 6, 18 – 30',
      score: 8.1,
      maxScore: 10,
      weight: 30,
      status: 'good',
      summary: 'Class Diagram, thiết kế thực thể (JOINED inheritance), RESTful API và Wireframe rất chi tiết.',
    },
    {
      id: 'pillar-4',
      name: 'Kế hoạch Kiểm thử & Rủi ro',
      shortName: 'Kiểm thử',
      chapters: 'Mục 10 – 11',
      pages: 'Trang 31 – 32',
      score: 6.1,
      maxScore: 10,
      weight: 15,
      status: 'low',
      summary: 'Có mô hình Test Pyramid nhưng thiếu số liệu thực nghiệm tải 500 req/s và kịch bản test cạnh tranh.',
    },
    {
      id: 'pillar-5',
      name: 'Quản lý Dự án & Trình bày',
      shortName: 'Trình bày & Quản lý',
      chapters: 'Mục 12 – 15',
      pages: 'Trang 32 – 36',
      score: 8.3,
      maxScore: 10,
      weight: 15,
      status: 'good',
      summary: 'Phân công công việc rõ ràng, có mục khai báo sử dụng AI minh bạch và 11 tài liệu tham khảo.',
    },
  ] as ReportPillarStat[],

  // Tóm tắt nhanh cho giảng viên
  executiveOverview:
    'Báo cáo đồ án "Hệ thống rạp phim CMS" (36 trang) được trình bày bài bản, đi từ phân tích hiện trạng (As-Is) đến thiết kế kiến trúc phân tầng, đặc tả Use-case, Class Diagram, chuẩn hóa RESTful API và giao diện UI/UX. Điểm sáng lớn nhất nằm ở phần đặc tả quy tắc nghiệp vụ đặt vé (Mục 8) và mô hình hóa dữ liệu (Mục 9). Tuy nhiên, phần Kế hoạch kiểm thử (Mục 10 - Trang 31) và xử lý đồng thời khi giữ ghế cần được giảng viên kiểm tra thêm khi chấm bảo vệ.',

  keyStrengths: [
    {
      text: 'Phân tích quy trình Đặt vé (Booking Workflow) và Bảng quy tắc nghiệp vụ (giới hạn tuổi T13/T16/T18, giữ ghế tạm thời) rất sát thực tế.',
      page: 13,
      section: 'Mục 8.1.2 & 8.1.3',
    },
    {
      text: 'Thiết kế Class Diagram và phân hệ thực thể (Cinema, Movie, Screening, Order, AddonItem kế thừa JOINED) rõ ràng, chuẩn OOP.',
      page: 18,
      section: 'Mục 9.1 & 9.2',
    },
    {
      text: 'Đặc tả đầy đủ danh mục RESTful API kèm tài liệu Swagger UI và hệ thống 15 màn hình Wireframe trực quan.',
      page: 24,
      section: 'Mục 9.3 & 9.4',
    },
  ],

  keyWeaknesses: [
    {
      text: 'Mục tiêu phi chức năng (xử lý 500 request/giây, giữ ghế không trùng dưới tải cao) mới dừng ở kế hoạch, chưa có bảng kết quả chạy JMeter/k6 thực tế.',
      page: 32,
      section: 'Mục 10.2.3',
    },
    {
      text: 'Thiếu sơ đồ triển khai vật lý (Deployment Diagram) và chưa mô tả rõ cơ chế giải phóng ghế tự động khi thanh toán timeout.',
      page: 6,
      section: 'Mục 5.1 & 5.2',
    },
  ],

  // Gợi ý 3 câu hỏi vấn đáp cho giảng viên khi chấm bảo vệ
  suggestedQuestions: [
    {
      id: 'q-1',
      topic: 'Xử lý tranh chấp ghế (Concurrency Control)',
      relatedCriterionCode: 'CRIT-04',
      page: 15,
      section: 'Mục 8.2.2 · Kiểm soát tài nguyên',
      question:
        'Tại Trang 15 (Mục 8.2.2), nhóm nêu cơ chế khóa ghế tạm thời khi có 2 khách hàng cùng chọn 1 ghế. Nhóm hiện thực cơ chế này ở tầng Database (Pessimistic/Optimistic Lock) hay dùng Redis? Khi khách tắt trình duyệt giữa chừng thì bao lâu ghế được nhả ra?',
      expectedPoint: 'Sinh viên cần chỉ rõ cơ chế TTL hoặc Scheduled Job giải phóng trạng thái ghế RESERVED.',
    },
    {
      id: 'q-2',
      topic: 'Thiết kế kế thừa CSDL (Inheritance Strategy)',
      relatedCriterionCode: 'CRIT-06',
      page: 22,
      section: 'Mục 9.2.5 · Phân hệ Products',
      question:
        'Tại Trang 22 (Mục 9.2.5), nhóm chọn chiến lược kế thừa JOINED cho lớp AddonItem (chia thành FoodDrink và Merchandise). Tại sao nhóm chọn JOINED thay vì SINGLE_TABLE khi truy vấn danh sách bắp nước cần tốc độ cao?',
      expectedPoint: 'Đánh giá sự hiểu biết của sinh viên về đánh đổi hiệu năng JOIN vs tính toàn vẹn dữ liệu (NULL columns).',
    },
    {
      id: 'q-3',
      topic: 'Kiểm chứng hiệu năng 500 requests/giây',
      relatedCriterionCode: 'CRIT-08',
      page: 32,
      section: 'Mục 10.2.3 · Performance & Security',
      question:
        'Tại Trang 32, nhóm đặt mục tiêu xử lý 500 request/giây cho API xem lịch chiếu. Nhóm đã thực hiện kiểm thử tải chưa và đâu là nút thắt cổ chai (bottleneck) lớn nhất hiện tại?',
      expectedPoint: 'Làm rõ mức độ hoàn thiện thực nghiệm và cách tối ưu truy vấn lịch chiếu.',
    },
  ] as DefenseQuestionItem[],

  // Mục lục nhảy nhanh trên trình xem PDF
  quickChapters: [
    { title: 'Trang bìa & Thông tin nhóm', page: 1 },
    { title: 'Mục lục báo cáo', page: 2 },
    { title: '1. Giới thiệu & Bối cảnh', page: 4 },
    { title: '2–4. Tổng quan & Phân tích nghiệp vụ', page: 5 },
    { title: '5. Kiến trúc hệ thống đề xuất', page: 6 },
    { title: '6–7. Yêu cầu chức năng & Phi chức năng', page: 7 },
    { title: '8. Đặc tả Use-case & Quy trình Đặt vé', page: 9, badge: 'Trọng tâm' },
    { title: '9.1–9.2. Thiết kế Class Diagram & Thực thể', page: 18, badge: 'Trọng tâm' },
    { title: '9.3. Thiết kế RESTful API & Swagger', page: 23 },
    { title: '9.4. Thiết kế Giao diện (UI/UX Wireframes)', page: 25 },
    { title: '9.5. Sơ đồ tuần tự (Sequence Diagram)', page: 30 },
    { title: '10–11. Kế hoạch Kiểm thử & Rủi ro', page: 31, badge: 'Cần xem' },
    { title: '12–14. Kế hoạch dự án & Khai báo AI', page: 33 },
    { title: '15. Kết luận & Tài liệu tham khảo', page: 35 },
  ] as QuickJumpChapter[],

  // 10 Tiêu chí chấm điểm chi tiết kèm bằng chứng nhảy đúng tới trang PDF
  criteria: [
    {
      id: 'crit-01',
      code: 'CRIT-01',
      title: 'Bối cảnh, Lý do chọn đề tài & Phạm vi hệ thống',
      pillar: 'Đặt vấn đề & Nghiệp vụ',
      weight: 10,
      proposedScore: 8.5,
      maxScore: 10,
      status: 'good',
      shortSummary:
        'Trình bày mạch lạc nhu cầu chuyển đổi số tại các rạp phim vừa và nhỏ; xác định rõ 4 nhóm người dùng và phạm vi hệ thống.',
      strengths: [
        'Nêu bật được hạn chế của mô hình bán vé thủ công truyền thống.',
        'Phân định rõ vai trò của Customer, Staff, Manager và Administrator.',
      ],
      weaknesses: [
        'Chưa dẫn chứng số liệu thống kê thị trường cụ thể tại Việt Nam.',
      ],
      evidences: [
        {
          id: 'ev-01-1',
          label: 'Mục 1.1 · Bối cảnh nghiên cứu và lý do chọn đề tài',
          page: 4,
          section: 'Mục 1.1 (Trang 4)',
          quote:
            '“Tại nhiều rạp chiếu phim, đặc biệt là các rạp quy mô vừa và nhỏ, hệ thống quản lý vẫn còn mang tính thủ công hoặc rời rạc giữa các khâu: quản lý lịch chiếu, phòng chiếu, ghế ngồi, bán vé tại quầy và bán vé trực tuyến.”',
          comment: 'Xác định đúng vấn đề thực tiễn cần giải quyết của đề tài.',
          type: 'positive',
        },
        {
          id: 'ev-01-2',
          label: 'Mục 2.2 · Bảng phân nhóm Đối tượng sử dụng (Stakeholders)',
          page: 5,
          section: 'Mục 2.2 (Trang 5)',
          quote:
            '“Bảng Stakeholders & Users: Customer (Xem phim, đặt vé, thanh toán), Staff (Bán vé, soát vé QR, bán bắp nước), Manager (Quản lý lịch chiếu, phim, báo cáo), Administrator (Quản trị hệ thống, phân quyền).”',
          comment: 'Xác định đầy đủ các tác nhân tương tác với hệ thống.',
          type: 'positive',
        },
      ],
    },
    {
      id: 'crit-02',
      code: 'CRIT-02',
      title: 'Phân tích Nghiệp vụ (As-Is / To-Be) & Mục tiêu dự án',
      pillar: 'Đặt vấn đề & Nghiệp vụ',
      weight: 10,
      proposedScore: 8.7,
      maxScore: 10,
      status: 'good',
      shortSummary:
        'So sánh rõ ràng quy trình hiện trạng (As-Is) và giải pháp đề xuất (To-Be), đặt ra các mục tiêu định lượng cụ thể.',
      strengths: [
        'Chỉ ra trực diện 4 điểm nghẽn của quy trình As-Is (sai sót thủ công, khó kiểm soát ghế trống, trùng ghế).',
        'Mục tiêu To-Be giải quyết trọn vẹn bài toán đồng bộ thời gian thực.',
      ],
      weaknesses: [
        'Có thể bổ sung thêm lưu đồ BPMN so sánh trước và sau khi áp dụng hệ thống.',
      ],
      evidences: [
        {
          id: 'ev-02-1',
          label: 'Mục 4.1 & 4.2 · Phân tích Hiện trạng (As-Is) và Giải pháp (To-Be)',
          page: 6,
          section: 'Mục 4 (Trang 6)',
          quote:
            '“4.1 Hiện trạng (As-Is): Bán vé thủ công dễ sai sót; Khó kiểm soát ghế trống; Không có dữ liệu thống kê thời gian thực... 4.2 Giải pháp đề xuất (To-Be): Tự động hóa quy trình đặt vé; Quản lý tập trung trên nền tảng web; Đồng bộ dữ liệu thời gian thực.”',
          comment: 'Đối chiếu As-Is và To-Be ngắn gọn, đi thẳng vào trọng tâm.',
          type: 'positive',
        },
      ],
    },
    {
      id: 'crit-03',
      code: 'CRIT-03',
      title: 'Đặc tả Yêu cầu Chức năng & Phi chức năng',
      pillar: 'Đặc tả Yêu cầu & Use-case',
      weight: 10,
      proposedScore: 8.2,
      maxScore: 10,
      status: 'good',
      shortSummary:
        'Liệt kê đầy đủ yêu cầu chức năng cho 4 phân hệ và đặt ra các ngưỡng phi chức năng (Performance, Reliability, Security) rõ ràng.',
      strengths: [
        'Có chỉ số SLA cụ thể: thời gian phản hồi ≤ 2 giây, Uptime ≥ 99.9%, phục hồi sự cố ≤ 10 phút.',
        'Đề cập cơ chế mã hóa mật khẩu, phân quyền RBAC và chống gian lận.',
      ],
      weaknesses: [
        'Một số chỉ số phi chức năng (như Uptime 99.9%) khá tham vọng so với quy mô đồ án môn học.',
      ],
      evidences: [
        {
          id: 'ev-03-1',
          label: 'Mục 6 · Yêu cầu chức năng theo 4 nhóm tác nhân',
          page: 7,
          section: 'Mục 6 (Trang 7)',
          quote:
            '“6.1 Chức năng cho Khách hàng: Xem sơ đồ ghế thời gian thực, chọn ghế, giữ ghế tạm thời... 6.4 Chức năng hệ thống: Tự động khóa ghế khi đang giao dịch; Tự động hủy giữ ghế khi hết thời gian.”',
          comment: 'Bao quát tốt các tính năng cốt lõi của hệ thống đặt vé.',
          type: 'positive',
        },
        {
          id: 'ev-03-2',
          label: 'Mục 7.1 & 7.2 · Yêu cầu Hiệu năng và Độ tin cậy',
          page: 8,
          section: 'Mục 7.2 (Trang 8)',
          quote:
            '“7.1 Hiệu năng: Thời gian phản hồi ≤ 2 giây; Hỗ trợ ≥ 500 người dùng đồng thời. 7.2 Độ tin cậy & sẵn sàng: Uptime ≥ 99.9%; Phục hồi sự cố ≤ 10 phút; Backup dữ liệu hằng ngày.”',
          comment: 'Định lượng rõ ràng nhưng cần chứng minh thêm ở phần kiểm thử.',
          type: 'warning',
        },
      ],
    },
    {
      id: 'crit-04',
      code: 'CRIT-04',
      title: 'Mô hình Use-Case & Quy tắc Nghiệp vụ (Business Rules)',
      pillar: 'Đặc tả Yêu cầu & Use-case',
      weight: 15,
      proposedScore: 8.8,
      maxScore: 10,
      status: 'good',
      shortSummary:
        'Phần làm tốt nhất của báo cáo: kịch bản Use-case chi tiết tới từng Exception Flow và bảng quy tắc nghiệp vụ rất chặt chẽ.',
      strengths: [
        'Đặc tả đầy đủ Preconditions, Trigger, Normal steps, Alternative flows và Exception flows (EF).',
        'Bảng Business Rules quy định rõ ràng về độ tuổi (T13/T16/T18), giữ ghế và hoàn hủy vé.',
      ],
      weaknesses: [
        'Cần làm rõ hơn thời gian timeout mặc định khi giữ ghế (ví dụ 5 phút hay 10 phút).',
      ],
      evidences: [
        {
          id: 'ev-04-1',
          label: 'Mục 8.1.2 · Quy trình nghiệp vụ Đặt vé (Booking Workflow)',
          page: 13,
          section: 'Mục 8.1.2 (Trang 13)',
          quote:
            '“Quy trình đặt vé được thiết kế nhằm tối ưu hóa trải nghiệm người dùng và đảm bảo tính toàn vẹn của dữ liệu giao dịch... Khám phá & Lựa chọn -> Kiểm tra trạng thái ghế -> Giữ chỗ tạm thời -> Thanh toán & Xuất vé QR.”',
          comment: 'Luồng nghiệp vụ đặt vé được phân tích sâu và hợp lý.',
          type: 'positive',
        },
        {
          id: 'ev-04-2',
          label: 'Mục 8.1.3 · Bảng quy tắc nghiệp vụ (Business Rules)',
          page: 14,
          section: 'Mục 8.1.3 (Trang 14)',
          quote:
            '“Độ tuổi xem phim: Hệ thống bắt buộc hiển thị cảnh báo và yêu cầu xác nhận độ tuổi đối với các phim gắn nhãn T13, T16, T18... Giữ ghế tạm thời: Ghế đang chọn sẽ được khóa tạm thời để tránh xung đột.”',
          comment: 'Ràng buộc nghiệp vụ rõ ràng, dễ chuyển hóa thành code kiểm tra.',
          type: 'positive',
        },
        {
          id: 'ev-04-3',
          label: 'Mục 8.2.2 · Cơ chế kiểm soát tài nguyên và xung đột lịch chiếu',
          page: 15,
          section: 'Mục 8.2.2 (Trang 15)',
          quote:
            '“Cơ chế kiểm soát tài nguyên và xung đột: Hệ thống kiểm tra trùng phòng chiếu và khung giờ (bao gồm cả thời gian dọn phòng giữa 2 suất chiếu) trước khi cho phép Manager lưu lịch chiếu mới.”',
          comment: 'Xét đến cả thời gian dọn phòng giữa các suất chiếu — điểm cộng thực tế rất tốt.',
          type: 'positive',
        },
      ],
    },
    {
      id: 'crit-05',
      code: 'CRIT-05',
      title: 'Kiến trúc Tổng thể & Mô hình Phân tầng',
      pillar: 'Kiến trúc & Thiết kế chi tiết',
      weight: 10,
      proposedScore: 7.4,
      maxScore: 10,
      status: 'review',
      shortSummary:
        'Lựa chọn kiến trúc phân tầng (Presentation – Business Logic – Data Access – Database) phù hợp, nhưng trình bày còn hơi ngắn gọn.',
      strengths: [
        'Phân tách rõ trách nhiệm của 4 tầng trong kiến trúc hệ thống.',
        'Lựa chọn công nghệ Spring Boot + ReactJS + Relational DB phù hợp với bài toán giao dịch ACID.',
      ],
      weaknesses: [
        'Mục 5 (Trang 6) chỉ dài chưa tới 1 trang, thiếu sơ đồ kiến trúc tổng thể (System Architecture Diagram) và sơ đồ triển khai.',
      ],
      evidences: [
        {
          id: 'ev-05-1',
          label: 'Mục 5.1 & 5.2 · Tổng quan kiến trúc & Mô hình phân tầng',
          page: 6,
          section: 'Mục 5 (Trang 6)',
          quote:
            '“5.1 Tổng quan kiến trúc: Hệ thống sử dụng kiến trúc phân tầng (Layered Architecture) kết hợp mô hình dịch vụ. 5.2 Mô hình phân tầng: Presentation Layer (Web/Mobile UI) -> Business Logic Layer -> Data Access Layer -> Database Layer.”',
          comment: 'Mô tả đúng hướng nhưng thiếu hình vẽ kiến trúc và phân tích đánh đổi (trade-off).',
          type: 'warning',
        },
        {
          id: 'ev-05-2',
          label: 'Mục 9.5.1 · Sơ đồ tuần tự (Sequence Diagram: Đặt vé trực tuyến)',
          page: 30,
          section: 'Mục 9.5 (Trang 30)',
          quote:
            '“Hình 16: Sơ đồ tuần tự cho quy trình đặt vé trực tuyến — mô tả luồng tương tác giữa Customer, Frontend, BookingController, BookingService, PaymentGateway và Database.”',
          comment: 'Sequence Diagram ở trang 30 giúp làm rõ sự phối hợp giữa các tầng.',
          type: 'positive',
        },
      ],
    },
    {
      id: 'crit-06',
      code: 'CRIT-06',
      title: 'Thiết kế Chi tiết Thực thể & Sơ đồ Lớp (Class Diagram)',
      pillar: 'Kiến trúc & Thiết kế chi tiết',
      weight: 15,
      proposedScore: 8.6,
      maxScore: 10,
      status: 'good',
      shortSummary:
        'Mô hình Class Diagram (Hình 5) và đặc tả 5 phân hệ thực thể (Cinema, Movie, Screening, Staff/Customer, Products) rất chi tiết.',
      strengths: [
        'Sử dụng hợp lý Composite Primary Key cho phòng chiếu (branchId + roomNumber) và ghế ngồi.',
        'Áp dụng chiến lược kế thừa JOINED cho AddonItem (FoodDrink, Merchandise) và phân biệt rõ OnlineOrder / StaffOrder.',
      ],
      weaknesses: [
        'Hình Class Diagram tổng quan (Trang 18) có nhiều lớp nên chữ hơi nhỏ khi xem toàn trang.',
      ],
      evidences: [
        {
          id: 'ev-06-1',
          label: 'Mục 9.1 · Hình 5: Class Diagram tổng quan của hệ thống CMS',
          page: 18,
          section: 'Mục 9.1 (Trang 18)',
          quote:
            '“9.1 Class Diagram — Hình 5: Class diagram tổng quan của hệ thống CMS. 9.2 Mô tả thực thể chi tiết: 9.2.1 Phân hệ Cinema (Quản lý Rạp) gồm CinemaBranch, ScreeningRoom, Seat.”',
          comment: 'Sơ đồ lớp đầy đủ thuộc tính, kiểu dữ liệu và bội số quan hệ (multiplicity).',
          type: 'positive',
        },
        {
          id: 'ev-06-2',
          label: 'Mục 9.2.3 · Phân hệ Screening & Booking (Order, Ticket)',
          page: 21,
          section: 'Mục 9.2.3 (Trang 21)',
          quote:
            '“9.2.3.3 Order (Đơn hàng/Hóa đơn): Lưu trữ thông tin giao dịch tổng quát (orderId, orderTime, status, totalAmount). Kế thừa: Được chia thành OnlineOrder và StaffOrder.”',
          comment: 'Thiết kế tách bạch đơn đặt online và đơn bán tại quầy rất hợp lý.',
          type: 'positive',
        },
        {
          id: 'ev-06-3',
          label: 'Mục 9.2.5 · Phân hệ Products (AddonItem kế thừa JOINED)',
          page: 22,
          section: 'Mục 9.2.5 (Trang 22)',
          quote:
            '“9.2.5.1 AddonItem (Sản phẩm đi kèm): Lớp cơ sở cho các sản phẩm bán thêm. Kế thừa: Được chia thành FoodDrink và Merchandise thông qua chiến lược JOINED.”',
          comment: 'Vận dụng tốt các mẫu thiết kế ORM/JPA trong mô hình thực thể.',
          type: 'positive',
        },
      ],
    },
    {
      id: 'crit-07',
      code: 'CRIT-07',
      title: 'Thiết kế Giao diện (UI/UX) & Đặc tả RESTful API',
      pillar: 'Kiến trúc & Thiết kế chi tiết',
      weight: 10,
      proposedScore: 8.5,
      maxScore: 10,
      status: 'good',
      shortSummary:
        'Chuẩn hóa tốt quy ước RESTful API kèm giao diện Swagger UI và bộ 15 màn hình Wireframe cho cả Customer lẫn Admin Dashboard.',
      strengths: [
        'Phân nhóm API rõ ràng (/auth, /movies, /cinemas, /screenings, /bookings, /admin) kèm ảnh chụp Swagger UI.',
        'Bộ Wireframe (Trang 25–29) bao phủ trọn vẹn từ trang chủ, chọn ghế, thanh toán đến quản lý suất chiếu.',
      ],
      weaknesses: [
        'Chưa đính kèm cấu trúc JSON Response/Error payload mẫu cho trường hợp lỗi tranh chấp ghế.',
      ],
      evidences: [
        {
          id: 'ev-07-1',
          label: 'Mục 9.3.2 · Bảng đặc tả các nhóm API chính & Swagger UI',
          page: 23,
          section: 'Mục 9.3.2 (Trang 23–24)',
          quote:
            '“Nhóm API: /auth (Đăng ký, đăng nhập Local & Google, Refresh Token), /movies (CRUD, lọc thể loại), /screenings (Lịch chiếu, kiểm tra ghế trống)... Hình 6: Giao diện Swagger UI cho hệ thống CMS.”',
          comment: 'Tài liệu hóa API đầy đủ và trực quan qua Swagger UI.',
          type: 'positive',
        },
        {
          id: 'ev-07-2',
          label: 'Mục 9.4.1 & 9.4.2 · Hệ thống Wireframe Customer & Dashboard',
          page: 25,
          section: 'Mục 9.4 (Trang 25–29)',
          quote:
            '“Hình 7: Các màn hình chính của phía khách hàng: Trang chủ và Chi tiết phim. Hình 8: Các màn hình đặt vé của khách hàng: Chọn ghế và Thanh toán.”',
          comment: 'Giao diện chọn ghế và dashboard quản lý được thiết kế hiện đại, rõ ràng.',
          type: 'positive',
        },
      ],
    },
    {
      id: 'crit-08',
      code: 'CRIT-08',
      title: 'Kế hoạch Kiểm thử (Testing) & Đảm bảo Chất lượng',
      pillar: 'Kế hoạch Kiểm thử & Rủi ro',
      weight: 10,
      proposedScore: 5.8,
      maxScore: 10,
      status: 'low',
      shortSummary:
        'Đã đề xuất mô hình Test Pyramid (Unit, Integration, Performance) nhưng số lượng Test Case mẫu còn ít và thiếu báo cáo kết quả thực nghiệm.',
      strengths: [
        'Xác định đúng chiến lược kiểm thử phân tầng (Test Pyramid) và cấu hình bảo mật CORS, JWT.',
      ],
      weaknesses: [
        'Chỉ mới liệt kê một vài Test Case mẫu ở mức khái quát, thiếu bảng kết quả Pass/Fail cụ thể.',
        'Mục tiêu Performance 500 req/giây mới là kế hoạch, chưa có biểu đồ đo kiểm thực tế.',
      ],
      evidences: [
        {
          id: 'ev-08-1',
          label: 'Mục 10.1 & 10.2 · Chiến lược kiểm thử Test Pyramid & Test Cases mẫu',
          page: 31,
          section: 'Mục 10 (Trang 31)',
          quote:
            '“10.1 Chiến lược kiểm thử: Hệ thống áp dụng mô hình kiểm thử phân tầng (Test Pyramid) để đảm bảo tính ổn định và bảo mật ở các lớp nghiệp vụ quan trọng. 10.2.1 Unit Test... 10.2.2 Integration Test.”',
          comment: 'Có định hướng kiểm thử đúng nhưng nội dung trình bày còn khá tóm tắt.',
          type: 'warning',
        },
        {
          id: 'ev-08-2',
          label: 'Mục 10.2.3 · Kế hoạch kiểm thử Performance & Security',
          page: 32,
          section: 'Mục 10.2.3 (Trang 32)',
          quote:
            '“10.2.3 Performance & Security (Kế hoạch): Performance: Mục tiêu xử lý 500 request/giây cho các API xem lịch chiếu. Security: Đã cấu hình CORS, CSRF và bộ lọc JWT cho mọi request.”',
          comment: 'Cần bổ sung số liệu chạy kiểm thử tải thực tế thay vì chỉ nêu mục tiêu kế hoạch.',
          type: 'issue',
        },
      ],
    },
    {
      id: 'crit-09',
      code: 'CRIT-09',
      title: 'Quản lý Rủi ro, Kế hoạch Dự án & Phân công Nhiệm vụ',
      pillar: 'Quản lý Dự án & Trình bày',
      weight: 5,
      proposedScore: 8.0,
      maxScore: 10,
      status: 'good',
      shortSummary:
        'Xác định rõ rủi ro kỹ thuật, phân công nhiệm vụ cụ thể cho 3 thành viên và minh bạch trong việc khai báo sử dụng AI.',
      strengths: [
        'Bảng phân công nhiệm vụ và tiến độ theo từng giai đoạn rõ ràng (Trang 32–33).',
        'Mục 14 (Trang 34) khai báo minh bạch mục đích, phạm vi và giới hạn sử dụng AI trong dự án.',
      ],
      weaknesses: [
        'Phần Quản lý rủi ro (Mục 11 - Trang 32) chưa đánh giá mức độ tác động (Impact/Probability) của từng rủi ro.',
      ],
      evidences: [
        {
          id: 'ev-09-1',
          label: 'Mục 11 & 12 · Quản lý rủi ro & Phân công nhiệm vụ nhóm',
          page: 32,
          section: 'Mục 11 & 12 (Trang 32–33)',
          quote:
            '“11. Quản lý rủi ro: Xung đột dữ liệu khi nhiều người đặt vé cùng lúc -> Giải pháp: Sử dụng transaction và cơ chế khóa ghế tạm thời. 12.1 Phân công nhiệm vụ cho 3 thành viên.”',
          comment: 'Nhận diện đúng rủi ro cốt lõi của bài toán đặt vé rạp phim.',
          type: 'positive',
        },
        {
          id: 'ev-09-2',
          label: 'Mục 14 · Khai báo sử dụng AI trong dự án',
          page: 34,
          section: 'Mục 14 (Trang 34)',
          quote:
            '“14. Khai báo sử dụng AI trong dự án: Trong quá trình thực hiện đồ án, nhóm có sử dụng công cụ Trí tuệ Nhân tạo (AI) như một nguồn hỗ trợ. Việc sử dụng AI được khai báo minh bạch và cụ thể...”',
          comment: 'Điểm cộng lớn về tính liêm chính học thuật và minh bạch.',
          type: 'positive',
        },
      ],
    },
    {
      id: 'crit-10',
      code: 'CRIT-10',
      title: 'Hình thức Trình bày Báo cáo & Tài liệu Tham khảo',
      pillar: 'Quản lý Dự án & Trình bày',
      weight: 5,
      proposedScore: 8.4,
      maxScore: 10,
      status: 'good',
      shortSummary:
        'Bố cục báo cáo 36 trang chuẩn chỉnh theo mẫu ĐH Bách Khoa, hình vẽ rõ nét và có 11 tài liệu tham khảo uy tín.',
      strengths: [
        'Định dạng LaTeX sạch đẹp, đánh số mục lục, hình ảnh và bảng biểu nhất quán.',
        'Danh mục 11 tài liệu tham khảo (Trang 36) gồm các sách kinh điển (Sommerville, Clean Code, Fowler) và chuẩn RFC 7519.',
      ],
      weaknesses: [
        'Chưa gắn nhãn trích dẫn trực tiếp `[1]`, `[2]` vào từng câu tương ứng trong phần nội dung chính.',
      ],
      evidences: [
        {
          id: 'ev-10-1',
          label: 'Mục 15 · Kết luận và hướng phát triển trong tương lai',
          page: 35,
          section: 'Mục 15 (Trang 35)',
          quote:
            '“15.1 Kết luận: Đồ án đã trình bày toàn diện quá trình phân tích, thiết kế và đề xuất giải pháp cho Hệ thống quản lý rạp chiếu phim CMS... 15.2 Hướng phát triển: Tích hợp AI gợi ý phim, ứng dụng di động.”',
          comment: 'Tổng kết tốt những kết quả đạt được và hướng mở rộng khả thi.',
          type: 'positive',
        },
        {
          id: 'ev-10-2',
          label: 'Danh mục 11 Tài liệu tham khảo chuẩn học thuật',
          page: 36,
          section: 'Tài liệu tham khảo (Trang 36)',
          quote:
            '“1. Sommerville, I. (2016). Software Engineering (10th ed.). 2. Martin, R. C. (2008). Clean Code... 9. Jones, M., Bradley, J., & Sakimura, N. (2015). JSON Web Token (JWT), RFC 7519.”',
          comment: 'Nguồn tài liệu tham khảo chuẩn xác và bám sát công nghệ sử dụng trong đồ án.',
          type: 'positive',
        },
      ],
    },
  ] as RubricCriterionMock[],
};
