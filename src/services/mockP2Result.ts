import { Pipeline2DetailResult } from '@/types';

export interface StandardizedReferenceItem {
  id: string;
  marker: string;
  status: 'verified' | 'review' | 'uncited';
  title: string;
  authorsText: string;
  raw_citation: string;
  resolver: 'Crossref DOI' | 'Open Library' | 'Web Metadata' | 'IETF RFC Catalog';
  identifier: string;
  canonical_url: string;
  pdfLocation: string;
  abstract?: string;
  doi?: string | null;
}

export const standardizedReferencesList: StandardizedReferenceItem[] = [
  {
    id: 'ref-1',
    marker: '1',
    status: 'verified',
    title: 'Matrix Factorization Techniques for Recommender Systems',
    authorsText: 'Yehuda Koren, Robert Bell, Chris Volinsky (2009)',
    raw_citation:
      'Koren, Y., Bell, R., & Volinsky, C. (2009). Matrix factorization techniques for recommender systems. Computer, 42(8), 30-37.',
    resolver: 'Crossref DOI',
    identifier: '10.1109/MC.2009.263',
    canonical_url: 'https://doi.org/10.1109/MC.2009.263',
    pdfLocation: 'p.58 - 1.1',
    abstract:
      'As the Netflix Prize competition has demonstrated, matrix factorization models are superior to classic nearest-neighbor techniques for producing product recommendations, allowing the incorporation of additional information such as implicit feedback, temporal effects, and confidence levels.',
    doi: '10.1109/MC.2009.263',
  },
  {
    id: 'ref-2',
    marker: '2',
    status: 'uncited',
    title: 'GroupLens: An Architecture for Collaborative Filtering of Netnews',
    authorsText: 'Paul Resnick, Neophytos Iacovou, Mitesh Suchak, Peter Bergstrom, John Riedl (1994)',
    raw_citation:
      'Resnick, P., et al. (1994). GroupLens: an architecture for collaborative filtering of netnews. CSCW \'94.',
    resolver: 'Crossref DOI',
    identifier: '10.1145/192844.192905',
    canonical_url: 'https://doi.org/10.1145/192844.192905',
    pdfLocation: 'p.58 - 1.4',
    abstract:
      'Collaborative filtering often helps people make choices based on the opinions of other people. GroupLens is a system for collaborative filtering of netnews, to help people find articles they will like in the huge stream of available news.',
    doi: '10.1145/192844.192905',
  },
  {
    id: 'ref-3',
    marker: '3',
    status: 'uncited',
    title: 'Item-Based Collaborative Filtering Recommendation Algorithms',
    authorsText: 'Badrul Sarwar, George Karypis, Joseph Konstan, John Riedl (2001)',
    raw_citation:
      'Sarwar, B., et al. (2001). Item-based collaborative filtering recommendation algorithms. WWW \'01.',
    resolver: 'Crossref DOI',
    identifier: '10.1145/371920.372071',
    canonical_url: 'https://doi.org/10.1145/371920.372071',
    pdfLocation: 'p.58 - 1.5',
    abstract:
      'Recommender systems apply data analysis techniques to the problem of helping users find the items they would like to purchase. This paper analyzes different item-based recommendation generation algorithms.',
    doi: '10.1145/371920.372071',
  },
  {
    id: 'ref-4',
    marker: '4',
    status: 'uncited',
    title: 'BPR: Bayesian Personalized Ranking from Implicit Feedback',
    authorsText: 'Steffen Rendle, Christoph Freudenthaler, Zeno Gantner, Lars Schmidt-Thieme (2009)',
    raw_citation:
      'Rendle, S., et al. (2009). BPR: Bayesian personalized ranking from implicit feedback. UAI \'09.',
    resolver: 'Crossref DOI',
    identifier: '10.5555/1795114...',
    canonical_url: 'https://doi.org/10.5555/1795114.1795167',
    pdfLocation: 'p.58 - 1.6',
    abstract:
      'Item recommendation is the task of predicting a personalized ranking over a set of items. In this paper, we investigate the most common scenario where only implicit feedback is available.',
    doi: '10.5555/1795114.1795167',
  },
  {
    id: 'ref-5',
    marker: '5',
    status: 'verified',
    title: 'Neural Graph Collaborative Filtering',
    authorsText: 'Xiang Wang, Xiangnan He, Meng Wang, Fuli Feng, Tat-Seng Chua (2019)',
    raw_citation:
      'Wang, X., et al. (2019). Neural graph collaborative filtering. SIGIR \'19.',
    resolver: 'Crossref DOI',
    identifier: '10.1145/3331184.3331267',
    canonical_url: 'https://doi.org/10.1145/3331184.3331267',
    pdfLocation: 'p.58 - 1.7',
    abstract:
      'Learning vector representations of users and items lies at the core of modern recommender systems. In this work, we tackle the critical collaborative signal in high-hop user-item interactions through graph neural networks.',
    doi: '10.1145/3331184.3331267',
  },
  {
    id: 'ref-6',
    marker: '6',
    status: 'verified',
    title: 'LightGCN: Simplifying and Powering Graph Convolution Network for Recommendation',
    authorsText: 'Xiangnan He, Kuan Deng, Xiang Wang, Yan Li, Yongdong Zhang, Meng Wang (2020)',
    raw_citation:
      'He, X., et al. (2020). LightGCN: Simplifying and powering graph convolution network for recommendation. SIGIR \'20.',
    resolver: 'Crossref DOI',
    identifier: '10.1145/3397271.3401063',
    canonical_url: 'https://doi.org/10.1145/3397271.3401063',
    pdfLocation: 'p.58 - 1.8',
    abstract:
      'Graph Convolution Network (GCN) has become new state-of-the-art for collaborative filtering. We discover that feature transformation and nonlinear activation contribute little to the performance of CF, and propose LightGCN.',
    doi: '10.1145/3397271.3401063',
  },
  {
    id: 'ref-7',
    marker: '7',
    status: 'uncited',
    title: 'Attention Is All You Need',
    authorsText: 'Ashish Vaswani, Noam Shazeer, Niki Parmar, Jakob Uszkoreit et al. (NeurIPS 2017)',
    raw_citation:
      'Vaswani, A., et al. (2017). Attention is all you need. Advances in Neural Information Processing Systems.',
    resolver: 'Open Library',
    identifier: 'OL32918845M',
    canonical_url: 'https://openlibrary.org/works/OL32918845M',
    pdfLocation: 'p.58 - 1.9',
    abstract:
      'The dominant sequence transduction models are based on complex recurrent or convolutional neural networks. We propose a new simple network architecture, the Transformer, based solely on attention mechanisms.',
    doi: null,
  },
  {
    id: 'ref-8',
    marker: '8',
    status: 'review',
    title: 'Designing Data-Intensive Applications: The Big Ideas Behind Reliable, Scalable Systems',
    authorsText: 'Martin Kleppmann (O\'Reilly Media, 2017)',
    raw_citation:
      'Kleppmann, M. (2017). Designing Data-Intensive Applications. O\'Reilly Media.',
    resolver: 'Open Library',
    identifier: 'ISBN: 9781449373328',
    canonical_url: 'https://openlibrary.org/isbn/9781449373328',
    pdfLocation: 'p.58 - 1.10',
    abstract:
      'Data is at the center of many challenges in system design today. Difficult issues need to be figured out, such as scalability, consistency, reliability, efficiency, and maintainability.',
    doi: null,
  },
  {
    id: 'ref-9',
    marker: '9',
    status: 'uncited',
    title: 'Architectural Styles and the Design of Network-based Software Architectures',
    authorsText: 'Roy Thomas Fielding (PhD Dissertation, UC Irvine, 2000)',
    raw_citation:
      'Fielding, R. T. (2000). Architectural Styles and the Design of Network-based Software Architectures. Doctoral dissertation, UC Irvine.',
    resolver: 'Web Metadata',
    identifier: 'uci.edu/~fielding/...',
    canonical_url: 'https://www.ics.uci.edu/~fielding/pubs/dissertation/top.htm',
    pdfLocation: 'p.58 - 1.11',
    abstract:
      'This dissertation defines the architectural style called Representational State Transfer (REST) and applies it to guide the architectural design of modern Web software architectures.',
    doi: null,
  },
  {
    id: 'ref-10',
    marker: '10',
    status: 'verified',
    title: 'The OAuth 2.0 Authorization Framework',
    authorsText: 'Dick Hardt, Ed. (Internet Engineering Task Force RFC 6749, 2012)',
    raw_citation:
      'Hardt, D., Ed. (2012). The OAuth 2.0 Authorization Framework. RFC 6749.',
    resolver: 'IETF RFC Catalog',
    identifier: 'RFC 6749',
    canonical_url: 'https://datatracker.ietf.org/doc/html/rfc6749',
    pdfLocation: 'p.58 - 1.12',
    abstract:
      'The OAuth 2.0 authorization framework enables a third-party application to obtain limited access to an HTTP service, either on behalf of a resource owner by orchestrating an approval interaction.',
    doi: null,
  },
  {
    id: 'ref-11',
    marker: '11',
    status: 'uncited',
    title: 'Pro Git (Second Edition)',
    authorsText: 'Scott Chacon, Ben Straub (Apress, 2014)',
    raw_citation:
      'Chacon, S., & Straub, B. (2014). Pro Git. Apress.',
    resolver: 'Open Library',
    identifier: 'ISBN: 9781484200773',
    canonical_url: 'https://openlibrary.org/isbn/9781484200773',
    pdfLocation: 'p.58 - 1.13',
    abstract:
      'Pro Git (Second Edition) is your complete guide to Git. It covers everything from basic workflow to advanced branching, merging, and internals of Git repositories.',
    doi: null,
  },
];

export const mockPipeline2Result: Pipeline2DetailResult = {
  submission_id: '2387a33f-cb2d-40ef-808b-291348cb17c9',
  pipeline_run_id: '398660e8-d5ef-4dc6-a236-cdae12ecf389',
  status: 'requires_review',
  model_version: 'qwen2.5:7b',
  started_at: '2026-11-05 11:14:39.046510+00:00',
  finished_at: '2026-11-05 11:15:01.745972+00:00',
  duration_seconds: 22.7,
  metrics: {
    nei: 2,
    failed: 0,
    refute: 0,
    support: 3,
    succeeded: 3,
    total_pairs: 5,
    requires_review: 2,
    abstract_only_exits: 5,
    total_atomic_claims: 5,
    reference_resolution: {
      total: 11,
      resolved: 11,
      ambiguous: 0,
      not_found: 0,
      retryable_error: 0,
    },
    full_text_escalations: 0,
    low_confidence_escalations: 2,
  },
  references: standardizedReferencesList.map((item) => ({
    id: item.id,
    marker: `[${item.marker}]`,
    raw_citation: item.raw_citation,
    resolved_status: 'resolved',
    doi: item.doi,
    title: item.title,
    authors: [{ name: item.authorsText }],
    publication_year: 2020,
    canonical_url: item.canonical_url,
    abstract: item.abstract,
  })),
  citations: [
    {
      claim_id: '205d8d19-1736-4ce1-a19b-b35cd11b6d35',
      claim_text:
        'Hệ thống áp dụng mô hình phân rã ma trận Matrix Factorization để gợi ý phim cá nhân hóa cho người dùng.',
      citation_marker: '[1]',
      submission_reference_id: 'ref-1',
      reference_document_id: '0491434b-ea16-4d77-9fba-496ff0252409',
      verdict: 'SUPPORT',
      confidence: 0.9,
      status: 'succeeded',
      verification_stage: 'ABSTRACT',
      stage_history: ['ABSTRACT'],
      requires_review: false,
      reason_codes: ['CITATION_SUPPORTED'],
      rationale:
        'Tài liệu [1] của Koren et al. (2009) mô tả chi tiết kỹ thuật Matrix Factorization trong hệ thống gợi ý, hỗ trợ trực tiếp cho khẳng định của đề án.',
      atomic_claims: [
        {
          atom_id: 'atom-1',
          qualifiers: {},
          text_content:
            'Hệ thống áp dụng mô hình phân rã ma trận Matrix Factorization để gợi ý phim cá nhân hóa.',
        },
      ],
      atom_assessments: [
        {
          atom_id: 'atom-1',
          verdict: 'SUPPORT',
          rationale:
            'Bằng chứng từ tài liệu [1] xác nhận tính hiệu quả của Matrix Factorization trong bài toán dự đoán sở thích và xếp hạng gợi ý.',
          confidence: 0.9,
          supporting_evidence_ids: ['0491434b-ea16-4d77-9fba-496ff0252409'],
          contradicting_evidence_ids: [],
        },
      ],
    },
    {
      claim_id: 'bc55cc5a-2c54-4684-9727-942a7476f39a',
      claim_text: 'Kiến trúc cơ sở dữ liệu đảm bảo tính toàn vẹn dữ liệu ACID và khả năng chịu tải phân tán.',
      citation_marker: '[8]',
      submission_reference_id: 'ref-8',
      reference_document_id: '4bf7a6c4-628b-4794-ae3b-870a42e45971',
      verdict: 'NEI',
      confidence: 0.7,
      status: 'requires_review',
      verification_stage: 'ABSTRACT',
      stage_history: ['ABSTRACT'],
      requires_review: true,
      reason_codes: ['CITATION_INSUFFICIENT_EVIDENCE', 'LOW_CONFIDENCE'],
      rationale:
        'Sách của Martin Kleppmann [8] phân tích sâu về tính nhất quán và độ tin cậy của hệ thống phân tán, tuy nhiên trích yếu chưa cung cấp đủ bằng chứng chi tiết về cấu hình cụ thể được triển khai trong mã nguồn đồ án.',
      atomic_claims: [
        {
          atom_id: 'atom-1',
          qualifiers: {},
          text_content: 'Database ensures ACID consistency and distributed fault-tolerance.',
        },
      ],
      atom_assessments: [
        {
          atom_id: 'atom-1',
          verdict: 'NEI',
          rationale:
            'Cần đối soát thêm chương 7 (Transactions) và chương 9 (Consistency and Consensus) trong tài liệu gốc để kiểm tra.',
          confidence: 0.7,
          supporting_evidence_ids: [],
          contradicting_evidence_ids: [],
        },
      ],
    },
    {
      claim_id: 'c239f03b-ac07-44d7-8ed6-47906d606f40',
      claim_text: 'Thuật toán Neural Graph Collaborative Filtering khai thác mối quan hệ bậc cao giữa người dùng và sản phẩm.',
      citation_marker: '[5]',
      submission_reference_id: 'ref-5',
      reference_document_id: 'de940742-d9f3-4847-9371-4f595c55bca7',
      verdict: 'SUPPORT',
      confidence: 0.9,
      status: 'succeeded',
      verification_stage: 'ABSTRACT',
      stage_history: ['ABSTRACT'],
      requires_review: false,
      reason_codes: ['CITATION_SUPPORTED'],
      rationale:
        'Tài liệu [5] của Xiang Wang et al. (SIGIR 2019) chứng minh cơ chế lan truyền đồ thị bậc cao (high-hop propagation) trong mạng neural graph.',
      atomic_claims: [
        {
          atom_id: 'atom-1',
          qualifiers: {},
          text_content: 'Neural Graph Collaborative Filtering captures high-order user-item relationships.',
        },
      ],
      atom_assessments: [
        {
          atom_id: 'atom-1',
          verdict: 'SUPPORT',
          rationale:
            'Trích yếu và kết quả thực nghiệm hoàn toàn chứng thực tuyên bố được nêu trong báo cáo đề án.',
          confidence: 0.9,
          supporting_evidence_ids: ['de940742-d9f3-4847-9371-4f595c55bca7'],
          contradicting_evidence_ids: [],
        },
      ],
    },
    {
      claim_id: 'c4b5e1e1-0c5f-470a-8b77-ddad60634eb2',
      claim_text: 'Hệ thống hỗ trợ xác thực và phân quyền truy cập thông qua chuẩn bảo mật OAuth 2.0.',
      citation_marker: '[10]',
      submission_reference_id: 'ref-10',
      reference_document_id: '22712e51-6327-443d-9a53-443166481b63',
      verdict: 'SUPPORT',
      confidence: 0.92,
      status: 'succeeded',
      verification_stage: 'ABSTRACT',
      stage_history: ['ABSTRACT'],
      requires_review: false,
      reason_codes: ['CITATION_SUPPORTED'],
      rationale:
        'Tài liệu RFC 6749 chuẩn hóa khung xác thực OAuth 2.0 cho các ứng dụng web và API của bên thứ ba.',
      atomic_claims: [
        {
          atom_id: 'atom-1',
          qualifiers: {},
          text_content: 'System supports authentication and authorization via OAuth 2.0 framework.',
        },
      ],
      atom_assessments: [
        {
          atom_id: 'atom-1',
          verdict: 'SUPPORT',
          rationale:
            'Tài liệu IETF RFC 6749 cung cấp cơ sở kỹ thuật chuẩn xác cho các luồng cấp quyền Authorization Code và Refresh Token.',
          confidence: 0.92,
          supporting_evidence_ids: ['22712e51-6327-443d-9a53-443166481b63'],
          contradicting_evidence_ids: [],
        },
      ],
    },
    {
      claim_id: 'eb05ec52-3400-4cf5-ad7c-a561b0033c50',
      claim_text: 'Mô hình LightGCN được đơn giản hóa nhằm tối ưu tốc độ huấn luyện và độ chính xác gợi ý.',
      citation_marker: '[6]',
      submission_reference_id: 'ref-6',
      reference_document_id: 'e9060188-b9ad-4d83-816d-c2c66a43981f',
      verdict: 'SUPPORT',
      confidence: 0.91,
      status: 'succeeded',
      verification_stage: 'ABSTRACT',
      stage_history: ['ABSTRACT'],
      requires_review: false,
      reason_codes: ['CITATION_SUPPORTED'],
      rationale:
        'Tài liệu [6] (He et al., SIGIR 2020) chứng minh việc lược bỏ các phép biến đổi phi tuyến giúp LightGCN đạt hiệu năng vượt trội.',
      atomic_claims: [
        {
          atom_id: 'atom-1',
          qualifiers: {},
          text_content: 'LightGCN is simplified to optimize training speed and recommendation accuracy.',
        },
      ],
      atom_assessments: [
        {
          atom_id: 'atom-1',
          verdict: 'SUPPORT',
          rationale:
            'Nội dung đối soát khớp chính xác với phần công bố của bài báo tại hội nghị SIGIR 2020.',
          confidence: 0.91,
          supporting_evidence_ids: ['e9060188-b9ad-4d83-816d-c2c66a43981f'],
          contradicting_evidence_ids: [],
        },
      ],
    },
  ],
  created_at: '2026-11-05 11:14:39.046510+00:00',
};
