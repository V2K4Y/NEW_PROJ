import { useEffect, useState } from 'react';
import { egAPICall } from '../Constant';

const useCurrentAffairs = (page) => {
    const [ca_list_data, setCaListData] = useState([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        // Fetch data when page changes
        const fetchData = async () => {
            const opt_req_parameters = {
                data: {
                    action: 'get_all_current_affairs',
                    page: page
                },
                method: 'GET'
            };
            const url = '/api/v1/currentAffairs';
            // Show global loader for page 1, and disable it for infinite scroll (page > 1)
            const resp = await egAPICall(url, null, null, opt_req_parameters, null, page > 1 ? false : true, true, 7);
            if (resp.status) {
                setCaListData((prev) => prev.concat(resp.result.data.data));
            }
            setLoading(false);
        };

        fetchData();
    }, [page]);

    return {ca_list_data, loading};
};

export default useCurrentAffairs;
