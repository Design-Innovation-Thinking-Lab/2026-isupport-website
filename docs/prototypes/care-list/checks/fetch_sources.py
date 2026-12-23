"""把官方頁面抓成純文字快照，存到 fixtures/sources/。

用法：python -I fetch_sources.py            （抓 URLS 裡還沒有快照的頁面）
      python -I fetch_sources.py --force    （全部重抓）

規則：用 curl 預設設定，不改 User-Agent、不登入。抓不到的頁面印在最後，不寫檔。
快照檔頭三行：URL、擷取日、HTTP 狀態；第四行 --- 之後是文字。
"""
import re
import subprocess
import sys
import tempfile
from datetime import date
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urljoin

OUT = Path(__file__).resolve().parent / "fixtures" / "sources"

# slug -> 網址。slug 只用英數與底線，check_sources_1108.mjs 用網址找快照，不靠 slug。
URLS = {
    "tp_bracelet_dosw": "https://dosw.gov.taipei/cp.aspx?n=25900D7F6D4932E5&s=067625AC00AA3553",
    "tp_bracelet_dementia": "https://dementia.gov.taipei/cp.aspx?n=FFFF93D0CD755041",
    "tp_fingerprint": "https://dementia.gov.taipei/cp.aspx?n=ECEFBC4ECEEC583F",
    "tp_gps": "https://dementia.gov.taipei/cp.aspx?n=326D6EFD8D6DDF84",
    "tp_dosw_residential": "https://dosw.gov.taipei/cp.aspx?n=E043BCDD5FD99A44",
    # 2026-12-04：官方把聯絡電話與洽辦單位搬到「洽辦資訊」分頁（同一個 n，加 s）
    "tp_dosw_residential_contact": "https://dosw.gov.taipei/cp.aspx?n=E043BCDD5FD99A44&s=A1C88B7C5D2C8916",
    "tp_dosw_aids_ltc": "https://dosw.gov.taipei/cp.aspx?n=743FC7866A1A3F3C",
    "tp_dosw_special_allowance": "https://dosw.gov.taipei/cp.aspx?n=71A6E290CB53671F",
    "tp_dosw_aids_disability": "https://dosw.gov.taipei/cp.aspx?n=49304F9B0793FFEF",
    "tp_dosw_disability_cert": "https://dosw.gov.taipei/cp.aspx?n=26BB4C5F2992FAFB",
    "tp_dosw_transport": "https://dosw.gov.taipei/cp.aspx?n=1847C5A001C1DC3C",
    "tp_dosw_family": "https://dosw.gov.taipei/cp.aspx?n=C7C58613FCCDA57E",
    "tp_health_foreign": "https://health.gov.taipei/News_Content.aspx?n=543E5C5FAF8B5828&sms=E13B8A974C8B2833&s=C57836778F22C392",
    "tp_dementia_index": "https://dementia.gov.taipei/Content_List.aspx?n=A7DEE678596F57AE",
    "n1966_care": "https://1966.gov.tw/LTC/cp-6451-69935-207.html",
    "n1966_respite": "https://1966.gov.tw/LTC/cp-6454-70075-207.html",
    "n1966_home_medical": "https://1966.gov.tw/LTC/cp-6458-70202-207.html",
    "n1966_centers": "https://1966.gov.tw/LTC/cp-6443-71027-207.html",
    "ntpc_service_ba": "https://www.careyou.ntpc.gov.tw/w/agecare/service-ba",
    "ntpc_service_bb": "https://www.careyou.ntpc.gov.tw/w/agecare/service-bb",
    "ntpc_service_bc": "https://www.careyou.ntpc.gov.tw/w/agecare/service-bc",
    "ntpc_service_g": "https://www.careyou.ntpc.gov.tw/w/agecare/service-g",
    "ntpc_service_d": "https://www.careyou.ntpc.gov.tw/w/agecare/service-d",
    "ntpc_apply_caregiver": "https://www.careyou.ntpc.gov.tw/w/agecare/apply-caregiver",
    "ntpc_residential": "https://www.careyou.ntpc.gov.tw/w/agecare/Residential",
    "ntpc_home_doctor": "https://www.careyou.ntpc.gov.tw/w/agecare/HomeDoctor",
    "ntpc_eservice_110105": "https://service.ntpc.gov.tw/eservice/CaseData.action?itemId=110105",
    "ntpc_eservice_110094": "https://service.ntpc.gov.tw/eservice/CaseData.action?itemId=110094",
    "ntpc_eservice_110022": "https://service.ntpc.gov.tw/eservice/CaseData.action?itemId=110022",
    "ntpc_eservice_110012": "https://service.ntpc.gov.tw/eservice/CaseData.action?itemId=110012",
    "ntpc_welfare_22008": "https://welfare.ntpc.gov.tw/viewService/show/22008?fromOpa=1",
    "ntpc_lkk_fingerprint": "https://lkk.ntpc.gov.tw/home.jsp?id=b9e7bc774ddd8afe",
    "ntpc_atrc_gps": "https://atrc.aihsin.ntpc.gov.tw/Service/2",
    "ntpc_missing_contact": "https://www.missing.ntpc.gov.tw/w/missing/contact",
    "tp_ltc_apply": "https://ltc.health.gov.taipei/tplcPublic/front/applyNormal",
    "tp_ltc_inquire": "https://ltc.health.gov.taipei/tplcPublic/front/applyInquire",
    "ntpc_ltc_apply": "https://service.ntpc.gov.tw/eservice/Ac124014.action",
    "ntpc_missing_cc": "https://www.missing.ntpc.gov.tw/w/missing/source_20120416235343870?id=20120415313604038",
    "n1966_foreign_home": "https://1966.gov.tw/LTC/cp-6460-69943-207.html",
    "n1966_aids": "https://1966.gov.tw/LTC/cp-6453-69940-207.html",
    "n1966_transport": "https://1966.gov.tw/LTC/cp-6452-69937-207.html",
    "n1966_pro": "https://1966.gov.tw/LTC/cp-6451-70123-207.html",
    "n1966_residential": "https://1966.gov.tw/LTC/cp-6457-69925-207.html",
    "law_ltc_benefit": "https://law.moj.gov.tw/LawClass/LawAll.aspx?pcode=L0070059",
    "tp_dosw_daycare": "https://dosw.gov.taipei/cp.aspx?n=3E3C1D86A51BF473",
    "tp_health_news_respite": "https://health.gov.taipei/News_Content.aspx?n=BB5A41BA1E6CA260&sms=72544237BBE4C5F6&s=D1BFC7E567D9659B",
    "tp_health_news_foreign": "https://health.gov.taipei/News_Content.aspx?n=BB5A41BA1E6CA260&sms=72544237BBE4C5F6&s=810BCFDA21E22239",
    "tp_health_dementia_res": "https://health.gov.taipei/cp.aspx?n=870BBE59CCB616F6&s=50B11534E2BBCD6C",
    "tp_dementia_ltc": "https://dementia.gov.taipei/Content_List.aspx?n=A8A1AE78E681E386",
    "tp_dementia_cert": "https://dementia.gov.taipei/cp.aspx?n=AEEE350CBA3EEACE",
    "ntpc_service_s": "https://www.careyou.ntpc.gov.tw/w/agecare/service-s",
    "ntpc_missing_hospital": "https://www.missing.ntpc.gov.tw/w/missing/source_20120917251882227?id=20120917011830741",
    "tp_ltcfacility": "https://ltcfacility.gov.taipei/",
    "tp_orgvac": "https://orgvacinqusys.gov.taipei/",
    "mol_foreign": "https://www.mol.gov.tw/1607/28690/83093/83096/83102/83116/lpsimplelist",
    "sp_mohw_hotlines": "https://www.mohw.gov.tw/fp-23-135-1.html",
    "sp_mohw_caregiver_line_news": "https://www.mohw.gov.tw/cp-6649-79309-1.html",
    "sp_mohw_caregiver_line_old": "https://www.mohw.gov.tw/cp-2633-14643-1.html",
    "sp_n1966_five_rules": "https://1966.gov.tw/LTC/cp-6455-75309-207.html",
    "sp_mohw_1925_news": "https://www.mohw.gov.tw/cp-16-48244-1.html",
    "sp_domh_1925": "https://dep.mohw.gov.tw/DOMHAOH/cp-4906-54077-107.html",
    "sp_mohw_1925_intro": "https://www.mohw.gov.tw/cp-16-19209-1.html",
    "sp_mohw_jiazhao_site": "https://www.mohw.gov.tw/cp-7176-83161-1.html",
    "sp_mohw_ltc_caregiver_support": "https://www.mohw.gov.tw/cp-5274-72446-1.html",
    "sp_tp_dosw_jiazhao_apply": "https://dosw.gov.taipei/cp.aspx?n=70898293C7B4ABE5",
    "sp_tp_dosw_jiazhao_contact": "https://dosw.gov.taipei/cp.aspx?n=C841CF887DAFD17F",
    "sp_tp_mental_counsel": "https://mental-health.gov.taipei/cp.aspx?n=F99C2A7517953986",
    "sp_tp_mental_services": "https://mental-health.gov.taipei/cp.aspx?n=AD3345BC609CEB27",
    "sp_ntpc_mental_center": "https://www.health.ntpc.gov.tw/article/%E6%96%B0%E5%8C%97%E5%B8%82%E7%A4%BE%E5%8D%80%E5%BF%83%E7%90%86%E8%A1%9B%E7%94%9F%E4%B8%AD%E5%BF%831",
    "sp_mohw_youth_2026": "https://www.mohw.gov.tw/cp-16-85046-1.html",
    "sp_domh_youth_2026": "https://dep.mohw.gov.tw/DOMHAOH/cp-502-85046-107.html",
    "pl_mohw_acp_nhi": "https://www.mohw.gov.tw/cp-16-82352-1.html",
    "pl_tp_health_acp": "https://health.gov.taipei/News.aspx?n=022068E6CC59D35E&sms=4946D28B69E74BF2",
    "pl_tpech_acp_free": "https://tpech.gov.taipei/News_Content.aspx?n=0381CF277EE77AA8&sms=7DBB1078F2668764&s=F54B4D4CC44C8351",
    "pl_ntch_pam": "https://www.ntch.ntpc.gov.tw/home.jsp?id=b5d40f028a54ef93",
    "pl_gov_hospice_apply": "https://www.gov.tw/News_Content_2_375676",
    "pl_mohw_dnr_card": "https://www.mohw.gov.tw/cp-2625-19388-1.html",
    "pl_moj_intended_guardian": "https://www.moj.gov.tw/2204/2795/2796/37832/",
    "pl_law_civil_1113_2": "https://law.moj.gov.tw/LawClass/LawParaDeatil.aspx?pcode=B0000001&bp=121",
    "pl_fsc_trust_news_2026": "https://www.fsc.gov.tw/ch/home.jsp?id=96&parentpath=0,2&mcustomize=news_view.jsp&dataserno=202603260001&toolsflag=Y&dtable=News",
    "pl_fsc_aging_finance": "https://www.fsc.gov.tw/ch/home.jsp?id=495&parentpath=0,7",
    "sp_n1966_jiazhao_list": "https://1966.gov.tw/LTC/lp-6455-207.html",
    "sp_ntpc_sw_disabled_jiazhao": "https://www.sw.ntpc.gov.tw/home.jsp?id=5d499342b11990bc",
    "sp_ntpc_wedid_dementia_network": "https://wedid.ntpc.gov.tw/Governance/Detail/AXzxvdJZLRBy",
    "pl_tp_health_acp_list_pdf": "https://health.gov.taipei/News_Content.aspx?n=022068E6CC59D35E&sms=4946D28B69E74BF2&s=7CBC29EA9C0AB5BA",
    "pl_tpech_acp_book": "https://tpech.gov.taipei/News_Content.aspx?n=4116B1D37FF74CFA&sms=7D2D8361A3FCFF6C&s=E191286144B90642",
    "pl_mohw_acp_agencies_news": "https://www.mohw.gov.tw/cp-16-45986-1.html",
    "pl_mohw_pam_law_agencies": "https://www.mohw.gov.tw/cp-17-45985-1.html",
    "pl_mohw_11_disease": "https://www.mohw.gov.tw/cp-16-50877-1.html",
    "pl_moj_intended_law_news": "https://www.moj.gov.tw/2204/2795/2796/58916/",
    "pl_law_pam": "https://law.moj.gov.tw/LawClass/LawAll.aspx?PCode=L0020189",
    "pl_law_hospice": "https://law.moj.gov.tw/LawClass/LawAll.aspx?pcode=L0020066",
    "pl_tpech_dementia_acp_faq": "https://dementiafc.tpech.gov.tw/Home/Faq/45",
    "pl_fsc_trust_news_2022": "https://www.fsc.gov.tw/ch/home.jsp?id=2&parentpath=0&mcustomize=news_view.jsp&dataserno=202209290003&dtable=News",
    "sp_domh_community_counsel_list": "https://dep.mohw.gov.tw/DOMHAOH/np-4558-107.html",
    "sp_domh_youth_program": "https://dep.mohw.gov.tw/DOMHAOH/np-7168-107.html",
    "sp_ntpc_banqiao_counsel": "https://banqiao.health.ntpc.gov.tw/article/%E6%9D%BF%E6%A9%8B%E5%8D%80%E5%B1%85%E6%B0%91%E5%85%8D%E8%B2%BB%E5%BF%83%E7%90%86%E8%AB%AE%E5%95%86%E6%9C%8D%E5%8B%99",
    "sp_ntpc_xinzhuang_counsel": "https://xinzhuang.health.ntpc.gov.tw/article/%E5%BF%83%E7%90%86%E8%AB%AE%E5%95%86%E6%9C%8D%E5%8B%99",
    "sp_tp_mental_home": "https://mental-health.gov.taipei/",
    "sp_ntpc_careyou_family": "https://www.careyou.ntpc.gov.tw/w/agecare/Family",
    "sp_n1966_jiazhao_distribution": "https://1966.gov.tw/LTC/cp-6455-86147-207.html",
    "sp_n1966_jiazhao_rules": "https://1966.gov.tw/LTC/cp-6455-69938-207.html",
    "sp_ntpc_youth_program_info": "https://www.health.ntpc.gov.tw/article/%E3%80%8C15%EF%BC%8D45%E6%AD%B2%E9%9D%92%E5%A3%AF%E4%B8%96%E4%BB%A3%E5%BF%83%E7%90%86%E5%81%A5%E5%BA%B7%E6%94%AF%E6%8C%81%E6%96%B9%E6%A1%88%E3%80%8D%E7%9B%B8%E9%97%9C%E8%B3%87%E8%A8%8A2026032416",
    "sp_taichung_youth_program_115": "https://www.health.taichung.gov.tw/26198/26327/26844/1961332/1961333/2712953",
    "sp_sps_youth_site": "https://sps.mohw.gov.tw/mhs/",
    "sp_tp_mental_caregiver_article": "https://mental-health.gov.taipei/News_Content.aspx?n=82A4603D79803911&sms=F699D0A0E5E848C2&s=F8AE350129D7EFAE",
    "pl_fsc_cyclopedia_trust": "https://www.fsc.gov.tw/ch/home.jsp?id=940&parentpath=0,5&mcustomize=cyclopedia_view.jsp&dataserno=380",
    "pl_judicial_weekly_trust_guardian": "https://www.judicial.gov.tw/tw/cp-1429-576931-27d6d-1.html",
    # 2026-11-15 夜間批次：dx_（掛哪一科）、rs_（住宿式機構）、fc_（外籍看護）的網頁快照。
    # PDF 抽出的快照（slug 含 _pdf，以及 fc_wda_foreign_faq、fc_mohw_exempt_faq、fc_tp_health_foreign_qa、fc_ntpc_foreign_docs、fc_ntpc_foreign_flow）
    # 不放進 URLS：to_text 只處理 HTML，--force 會把它們蓋成亂碼。
    "dx_gov_tw_suspect_dementia": "https://www.gov.tw/News_Content_26_855729",
    "dx_mohw_cc_news": "https://www.mohw.gov.tw/cp-3250-29917-1.html",
    "dx_n1966_dementia_resources": "https://1966.gov.tw/LTC/cp-6456-69825-207.html",
    "dx_ntpc_wedid_missing": "https://wedid.ntpc.gov.tw/Governance/Detail/AXzxvdJZLRBy",
    "dx_tp_faq_refuse_doctor": "https://www.gov.taipei/News_Content.aspx?n=EEC70A4186D4C828&sms=87415A8B9CE81B16&s=CB773683A5733229",
    "dx_tp_faq_resources": "https://www.gov.taipei/News_Content.aspx?n=EEC70A4186D4C828&sms=87415A8B9CE81B16&s=C5D3E0204BC930AF",
    "dx_tp_faq_which_dept": "https://www.gov.taipei/News_Content.aspx?n=EEC70A4186D4C828&sms=87415A8B9CE81B16&s=C407F70076625DB6",
    "rs_gov_tw_residential_subsidy": "https://www.gov.tw/News_Content_26_556149",
    "rs_mohw_subsidy_qa_public": "https://www.mohw.gov.tw/dl-102600-e2676cd5-c570-41fd-8f29-0e1921ca8efe.html",
    "rs_n1966_accreditation": "https://1966.gov.tw/LTC/cp-6457-69929-207.html",
    "rs_ntpc_lkk_residential_ltc": "https://lkk.ntpc.gov.tw/home.jsp?id=ba26c54729af2d35",
    "rs_ntpc_lkk_welfare_inst": "https://lkk.ntpc.gov.tw/home.jsp?id=2e55600974d3b4ad",
    "rs_ntpc_residential_roster": "https://www.careyou.ntpc.gov.tw/w/agecare/InstitutionalRoster",
    "rs_tp_dementia_institution": "https://dementia.gov.taipei/cp.aspx?n=A7D265FAFC9FE7ED",
    "rs_tp_elders_residential": "https://elders.gov.taipei/News_Content.aspx?n=9C14AA08DBB34EB9&sms=21884AF41A49B03F&s=1EC6C184C82369B1",
    "rs_tp_faq_bed_status": "https://dosw.gov.taipei/News_Content.aspx?n=91F35523B74F69AC&sms=87415A8B9CE81B16&s=DBE00FB3EC00507A",
    "rs_tp_faq_care_home": "https://www.gov.taipei/News_Content.aspx?n=EEC70A4186D4C828&sms=87415A8B9CE81B16&s=600AE2BB925DAB40",
    "rs_tp_faq_types": "https://dosw.gov.taipei/News_Content.aspx?n=91F35523B74F69AC&sms=87415A8B9CE81B16&s=FE1C946372823B5A",
    "rs_tp_health_nursinghome": "https://health.gov.taipei/News_Content.aspx?n=B283D71AA0A7D98A&sms=EDD21D8B4B037BC3&s=3B9E85AB87282057",
    "rs_tp_health_subsidy_notice": "https://health.gov.taipei/News_Content.aspx?n=37BFC96DA0FD8DC4&sms=023036305F3D58E6&s=4B16511C293C91E5",
    "rs_tp_law_nursinghome_fee": "https://laws.gov.taipei/Law/LawSearch/LawArticleContent/FL059467",
    "rs_tp_wshc_whitelist": "https://www.wshc.gov.taipei/News_Content.aspx?n=2E19ACD85E2CAADD&sms=87415A8B9CE81B16&s=12A4E191894D67FC",
    "fc_wda_fee_rules": "https://fw.wda.gov.tw/wda-employer/home/extra-come-to-tw/index/subCategory/2c95efb39839190201983a73f049053d?locale=zh",
    "fc_wda_fee_standard": "https://fw.wda.gov.tw/wda-employer/home/extra-come-to-tw/index/subCategory/2c95efb39839190201983a74112f053f?locale=zh",
    "fc_wda_fee_faq": "https://fw.wda.gov.tw/wda-employer/home/extra-come-to-tw/index/subCategory/2c95efb39839190201983a747b44054a?locale=zh",
    "fc_wda_absconded_report": "https://fw.wda.gov.tw/wda-employer/home/extra-come-to-tw/index/subCategory/2c95efb39aa3141d019aa3de4cec00fd?locale=zh",
    "fc_wda_absconded_def": "https://fw.wda.gov.tw/wda-employer/home/extra-come-to-tw/index/subCategory/2c95efb39aa3141d019aa3de91960101?locale=zh",
    "fc_wda_leave": "https://fw.wda.gov.tw/wda-employer/home/extra-come-to-tw/index/subCategory/2c95efb38e5d7562018e5f76efd7042e?locale=zh",
    "fc_n1966_faq_apply": "https://1966.gov.tw/LTC/cp-6533-70777-207.html",
    "fc_tp_dosw_faq_foreign_daycare": "https://dosw.gov.taipei/News_Content.aspx?n=91F35523B74F69AC&sms=87415A8B9CE81B16&s=253CAF2EA76BE56E",
    # 2026-11-18 目標頁改版（docs/查證表_目標頁改版項目_2026-11-18.md 與追溯表外籍看護段）的網頁快照。
    # PDF 抽出的快照（mn_law_disability_table2a_pdf、fc_wda_employer_handbook）不放進 URLS。
    "dx_tpech_first_visit": "https://tpech.gov.taipei/News_Content.aspx?n=FE839A417C34EB68&s=448D943C4EE55FA3",
    "dx_tpech_reg_notice": "https://tpech.gov.taipei/News_Content.aspx?n=16CD7930BD3BAA2D&sms=960CE2BE864E1189&s=BFDFD2C93965E1F9",
    "rs_domh_psy_nursing": "https://dep.mohw.gov.tw/domhaoh/cp-403-61855-107.html",
    "hp_tp_health_discharge": "https://health.gov.taipei/News_Content.aspx?n=26224E50941C912A&s=6209A147738D85D1&sms=88CB8FF290426B1F",
    "mn_tp_faq_loan_aids": "https://dosw.gov.taipei/News_Content.aspx?n=91F35523B74F69AC&sms=87415A8B9CE81B16&s=F485CD2E54C15847",
    "mn_law_disability_assess": "https://law.moj.gov.tw/LawClass/LawAll.aspx?pcode=L0020020",
    "mn_fsc_ltc_insurance_2019": "https://www.fsc.gov.tw/ch/home.jsp?aplistdn=ou%3Dnews%2Cou%3Dmultisite%2Cou%3Dchinese%2Cou%3Dap_root%2Co%3Dfsc%2Cc%3Dtw&dataserno=201901080006&dtable=News&id=96&mcustomize=news_view.jsp&parentpath=0%2C2",
    "mn_tp_faq_ew_qual": "https://dosw.gov.taipei/News_Content.aspx?n=91F35523B74F69AC&sms=87415A8B9CE81B16&s=EE2D3A7C1D46BE54",
    "mn_tp_faq_ew_amount": "https://dosw.gov.taipei/News_Content.aspx?n=91F35523B74F69AC&sms=87415A8B9CE81B16&s=E16F4AF301C201FC",
    "mn_tp_faq_ew_docs": "https://dosw.gov.taipei/News_Content.aspx?n=91F35523B74F69AC&sms=87415A8B9CE81B16&s=004E39EF1C41F6D9",
    "mn_tp_faq_ew_due": "https://dosw.gov.taipei/News_Content.aspx?n=91F35523B74F69AC&sms=87415A8B9CE81B16&s=9E59A43B89F8B416",
    "mn_tp_faq_ew_flow": "https://dosw.gov.taipei/News_Content.aspx?n=91F35523B74F69AC&sms=87415A8B9CE81B16&s=64523813AD1B99A4",
    "wd_tp_faq_missing": "https://www.gov.taipei/News_Content.aspx?n=EEC70A4186D4C828&sms=87415A8B9CE81B16&s=3A1DD3DFAA93DF59",
    "wd_ntpc_police_missing": "https://www.traffic.police.ntpc.gov.tw/cp-922-2067-27.html",
    "wd_moi_missing_rule": "https://glrs.moi.gov.tw/LawContent.aspx?id=GL000128",
    "wd_tp_faq_bracelet_gps": "https://dosw.gov.taipei/News_Content.aspx?n=91F35523B74F69AC&sms=87415A8B9CE81B16&s=6E578041C426AAE9",
    "wd_tp_dementia_care_skill": "https://dementia.gov.taipei/cp.aspx?n=CE18E38199718FAF",
    "pl_judicial_faq_q0446": "https://www.judicial.gov.tw/tw/lp-1654-1-xCat-04-1-60.html",
    "pl_law_trust": "https://law.moj.gov.tw/LawClass/LawAll.aspx?pcode=I0020024",
    "pl_tph_protect_dementia": "https://www.tph.moj.gov.tw/4421/4475/632364/960864/post",
    "pl_banking_reverse_mortgage": "https://www.banking.gov.tw/ch/home.jsp?id=490&parentpath=0,8,489",
    "pl_mohw_home_hospice": "https://www.mohw.gov.tw/cp-6560-76095-1.html",
    "fc_mol_salary_news": "https://www.mol.gov.tw/1607/1632/1633/58148/post",
    # 追溯表第 9 項「團體家屋屬於社區式服務」：查證表引的是臺北市社會局轉述的長期照顧服務法第 9 條，改引法規本文（全國通用）
    "rs_law_ltc_service_act": "https://law.moj.gov.tw/LawClass/LawAll.aspx?pcode=L0070040",
}

BLOCK = {"p", "div", "br", "li", "tr", "h1", "h2", "h3", "h4", "h5", "h6", "table", "ul", "ol", "section", "article", "dt", "dd", "title"}
SKIP = {"script", "style", "noscript"}


class T(HTMLParser):
    """連結文字後面接 [網址]，讓快照也能核對頁面上寫了哪些連結。"""

    def __init__(self, base):
        super().__init__(convert_charrefs=True)
        self.parts, self.skip, self.base, self.href = [], 0, base, None

    def handle_starttag(self, tag, attrs):
        if tag in SKIP:
            self.skip += 1
        elif tag in BLOCK:
            self.parts.append("\n")
        elif tag in ("td", "th"):
            self.parts.append(" ")
        elif tag == "a" and not self.skip:
            h = dict(attrs).get("href") or ""
            self.href = urljoin(self.base, h) if h and not h.startswith(("javascript:", "#", "mailto:")) else None

    def handle_endtag(self, tag):
        if tag in SKIP:
            self.skip = max(0, self.skip - 1)
        elif tag in BLOCK:
            self.parts.append("\n")
        elif tag == "a" and self.href:
            self.parts.append(f" [{self.href}] ")
            self.href = None

    def handle_data(self, data):
        if not self.skip:
            self.parts.append(data)


def to_text(raw: bytes, base: str) -> str:
    for enc in ("utf-8", "big5"):
        try:
            html = raw.decode(enc)
            break
        except UnicodeDecodeError:
            continue
    else:
        html = raw.decode("utf-8", errors="replace")
    p = T(base)
    p.feed(html)
    text = "".join(p.parts)
    text = re.sub(r"[ \t　\xa0]+", " ", text)
    text = re.sub(r"\n\s*\n+", "\n", text)
    return "\n".join(line.strip() for line in text.split("\n")).strip()


def fetch(url: str):
    with tempfile.TemporaryDirectory() as d:
        f = Path(d) / "page.bin"
        r = subprocess.run(["curl", "-sL", "-m", "60", "-o", str(f), "-w", "%{http_code}", url], capture_output=True, text=True)
        code = r.stdout.strip()
        raw = f.read_bytes() if f.exists() else b""
    return code, raw


def main():
    sys.stdout.reconfigure(encoding="utf-8")
    force = "--force" in sys.argv
    OUT.mkdir(parents=True, exist_ok=True)
    failed = []
    for slug, url in URLS.items():
        path = OUT / f"{slug}.txt"
        if path.exists() and not force:
            continue
        code, raw = fetch(url)
        text = to_text(raw, url) if raw else ""
        if code != "200" or len(text) < 200:
            failed.append((slug, url, code, len(text)))
            print(f"FAIL {slug} http={code} chars={len(text)}")
            continue
        head = f"URL: {url}\nFETCHED: {date.today().isoformat()}\nHTTP: {code}\n---\n"
        path.write_text(head + text + "\n", encoding="utf-8", newline="\n")
        print(f"OK   {slug} chars={len(text)}")
    print(f"抓不到 {len(failed)} 份")
    for slug, url, code, n in failed:
        print(f"  {slug} {url} http={code} chars={n}")


if __name__ == "__main__":
    main()
