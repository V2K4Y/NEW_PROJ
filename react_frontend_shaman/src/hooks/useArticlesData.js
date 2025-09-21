import { useEffect, useState } from "react";
import { BASE_URL, egAPICall } from "../Constant";

const useArticlesData = ({ l2_id, l2_single_allowed }) => {
    const [article_url, setArticleUrl] = useState(null);
    const [article_exam_page_data, setArticleExamPageData] = useState([]);

    useEffect(() => {
        // Reset state on l2_id change else it will show the old data to new l2 when no article is present in it
        setArticleUrl(null);
        setArticleExamPageData([]);

        // Return if not allowed
        if (!l2_single_allowed || !l2_id) return;

        const fetchArticleData = async () => {
            if (BASE_URL === 'https://testseries.edugorilla.com') {
                let opt_req_parameters = {
                    data: {
                        'l2_id': l2_id,
                        'action': 'get_about_exam_url'
                    },
                    method: 'POST'
                };
                let url = '/api/v1/android/generic_handler';
                let resp = await egAPICall(url, null, null, opt_req_parameters);
                if (resp.status) {
                    setArticleUrl(resp.result);
                }
            } else {
                let opt_req_parameters = {
                    data: {
                        'action': 'get_client_id_from_search_term',
                        'search_term': BASE_URL,
                        'API_KEY': '3562f9b746dad8804efd33eb77bfa7cf82eccf023ee8dda6f15d2677c9edcb5b'
                    },
                    method: 'GET'
                };
                let url = '/api/v1/local_service_operation';
                let resp = await egAPICall(url, null, null, opt_req_parameters);
                if (resp.status) {
                    let client_id = resp.result.data[0][2];
                    let url = `/static/json/l2_single_pages/${client_id}/${l2_id}.json`;
                    let about_exam_resp = await egAPICall(url, null, null, {}, null, false, false);
                    if (about_exam_resp) {
                        setArticleExamPageData(about_exam_resp.page_data);
                    }
                }
            }
        };

        fetchArticleData();
    }, [l2_id, l2_single_allowed]);

    return { article_url, article_exam_page_data };
};

export default useArticlesData;
