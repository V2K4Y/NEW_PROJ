import { useState, useEffect, useCallback } from "react";
import { egAPICall } from "../Constant";

const useDashboardQuizAndTestInsights = (l2_id) => {
    const [l2_details_ds, setL2DetailsDs] = useState(null);
    const [l3_insight, setL3Insight] = useState([]);
    const [quiz_insight, setQuizInsight] = useState({ quizzes: [] });

    const getL3DetailsFromL2Id = async (l2_id) => {
        let url = `/api/v1/ecatalog/L3/${l2_id}`;
        return (await egAPICall(url, null))["result"]["data"];
    }

    const updateQuizzesCard = useCallback(async (l2_id, l2_details = null) => {
        if (l2_details === null) {
            // "l2_details" is not "null" for cases when control comes here from function "apiCallForQuizAndTests". Otherwise its always "null".
            l2_details = await getL3DetailsFromL2Id(l2_id);
        }
        let quizzes = [];
        for (let quiz_raw_ds of l2_details['quizes']) {
            quizzes.push(quiz_raw_ds);
        }
        setQuizInsight({ quizzes });
    }, []);

    useEffect(() => {
        if (!l2_id) return;

        const updateTestseriesProgressCards = async (l2_id, l2_details) => {
            function getCardsUIDSFromL2DetailsDS(l2_details) {
                let l3_cards_ui_ds = [];
                for (let l3_ds of l2_details["L3"]) {
                    let l5_count = 0, l5_attempted_count = 0;
                    for (let l4_ds of l3_ds["L4"]) {
                        for (let l5_ds of l4_ds["L5"]) {
                            if (l5_ds[7]) {
                                l5_attempted_count += 1;
                            }
                        }
                        l5_count += l4_ds["L5"].length;
                    }
                    l3_cards_ui_ds.push([l3_ds.name, l5_attempted_count, l5_count, l3_ds.id]);
                }
                return l3_cards_ui_ds;
            }

            function getL4DetailsFromL3Id(l3_id) {
                let url = `/api/v1/ecatalog/L4/${l2_id}/${l3_id}`;
                return egAPICall(url, null);
            }

            for (let l3_ds of l2_details["L3"]) {
                let response_ds = await getL4DetailsFromL3Id(l3_ds["id"]);
                let l3_details_ds = response_ds["result"]["data"];
                l3_ds["L4"] = l3_details_ds;
            }
            let l3_cards_ui_ds = getCardsUIDSFromL2DetailsDS(l2_details);
            setL3Insight(l3_cards_ui_ds);
        }

        const apiCallForQuizAndTests = async (l2_id) => {
            const l2_details = await getL3DetailsFromL2Id(l2_id);
            setL2DetailsDs(l2_details);
            // API call for test series progress cards
            updateTestseriesProgressCards(l2_id, l2_details);
            updateQuizzesCard(l2_id, l2_details);
        };
        // API call to update tests and quiz data
        apiCallForQuizAndTests(l2_id);
    }, [l2_id, updateQuizzesCard]);

    return {
        l2_details_ds,
        l3_insight,
        quiz_insight,
        refreshQuizzesData: () => updateQuizzesCard(l2_id)
    };
};

export default useDashboardQuizAndTestInsights;