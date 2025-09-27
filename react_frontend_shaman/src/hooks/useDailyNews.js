import { useEffect, useState } from 'react';
import { egAPICall } from '../Constant';

const useDailyNews = (page) => {
    const [dn_data, setDnData] = useState([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        // Fetch data when page changes
        const fetchData = async () => {
            const opt_req_parameters = {
                data: {
                    action: 'get_all_current_news',
                    page: page
                },
                method: 'GET'
            };
            const url = '/api/v1/currentNews';
            // Show global loader for page 1, and disable it for infinite scroll (page > 1)
            const resp = await egAPICall(url, null, null, opt_req_parameters, null, page > 1 ? false : true, true, 8);
            if (resp.status) {
                const resp_data = resp.result.data.data;
                setDnData(resp_data);
            }
            setLoading(false);
        };

        fetchData();
    }, [page]);

    return {dn_data, loading};
};

export default useDailyNews;
