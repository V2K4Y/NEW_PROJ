import { useEffect, useState } from "react";
import { egAPICall } from "../Constant";


const useAddMoreExamScreen2Data = ({ prop_l0_name, prop_l1_data_get_url, openL2PageCommonScreen1Screen2, resetAddMoreExam2Modal }) => {

    const [selected_l2_id, setSelectedL2Id] = useState(null);
    const [selected_l2_name, setSelectedL2Name] = useState(null);
    const [l0_name, setL0Name] = useState(null);
    const [l1_ds_array, setL1DsArray] = useState([]);
    const [show_accordion_loader, setShowAccordionLoader] = useState(false);
    const [active_accordion_idx, setActiveAccordionIdx] = useState(null);

    const toggleModal = (l0_name = null, l1_data_get_url = null) => {
        if (l0_name !== null) {
            setL0Name(l0_name);
            let callback = (eg_this, resp) => {
                setL1DsArray(resp.result.data);
            }
            egAPICall(l1_data_get_url, callback, null, {}, null, true, true, 4);
        } else {
            setSelectedL2Id(null);
        }
    }

    const toggleL2Exams = (l2_id, l2_name) => {
        setSelectedL2Id(l2_id);
        setSelectedL2Name(l2_name);
    }
    
    const openl2page = async () => {
        if (selected_l2_id === null || selected_l2_name === null) {
            // Will return if user clicks without selecting any exam
            return;
        } 
        // Open the L2 page using the common function
        openL2PageCommonScreen1Screen2(selected_l2_id, selected_l2_name);
        // Close the current modal
        resetAddMoreExam2Modal();
    };

    const getL2DetailsFromL1Id = (l1_index) => {
        if (l1_ds_array[l1_index].L2.length === 0) {
            let url = `/api/v1/ecatalog/L2/${l1_ds_array[l1_index].id}`;
            setShowAccordionLoader(true);
            setActiveAccordionIdx(l1_index)
            let callback = (eg_this, resp) => {
                let temp_l1_ds = l1_ds_array;
                temp_l1_ds[l1_index].L2 = resp.result.data;
                setL1DsArray(temp_l1_ds);
                setShowAccordionLoader(false);
            }
            // Not showing global loader for this as gloabl loader is defined for full screen and this is accordion loader which doesn't cover full screen.
            egAPICall(url, callback, null, {}, null, false, true, 4);
        }
    }

    useEffect(() => {
        // If l0_name is present AND has changed compared to previous props and is also different from the current state (to prevent duplicate updates)
        if (prop_l0_name && prop_l1_data_get_url) {
            toggleModal(prop_l0_name, prop_l1_data_get_url);
        }
    }, [prop_l0_name,prop_l1_data_get_url])

    return (
       {
            selected_l2_name,
            selected_l2_id,
            l1_ds_array,
            l0_name,
            show_accordion_loader,
            active_accordion_idx,
            toggleL2Exams,
            openl2page,
            getL2DetailsFromL1Id
       }
    )
}

export default useAddMoreExamScreen2Data