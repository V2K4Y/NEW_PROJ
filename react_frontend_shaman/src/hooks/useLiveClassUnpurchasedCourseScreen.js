import { useCallback, useEffect, useState } from "react";

const useLiveClassUnpurchasedCourseScreen = ({live_class_unpurchased_course_details}) => {

    const [subject_details, setSubjectDetails] = useState([]);
    const [free_live_class_data, setFreeLiveClassData] = useState([]);

    const prepareUnpurchasedCourseData = useCallback(() => {
        let free_live_class_data = [];
        const updateSubjectsFreeLiveClassData = (data_array, sub_id = null, sub_name_teacher = null) => {
            // Function to filter free live class
            let free_live_class_available = [];
            data_array.forEach(data => {
                if (data[8]) {
                    free_live_class_available.push(data);
                }
            })
            if (free_live_class_available.length > 0) {
                free_live_class_data.push([sub_id, sub_name_teacher, free_live_class_available]);
            }
        }
        let subject_details = Object.entries(JSON.parse(live_class_unpurchased_course_details[2]).subjects);
        if (subject_details.length === 0) {
            // If subjects key is empty then will filter the free live class directly on courses
            updateSubjectsFreeLiveClassData(live_class_unpurchased_course_details[11]);
            setSubjectDetails([]);
            setFreeLiveClassData(free_live_class_data);
        } else {
            let sub_data_indexes_to_remove = [];
            // Mapping subjects data using subject id
            subject_details.forEach((data, index) => {
                const subject_data = live_class_unpurchased_course_details[11].filter((sub_data) => sub_data[2] === data[0]);
                if (subject_data.length > 0) {
                    data.push(subject_data);
                } else {
                    // Stores the subject index which don't have any lectures in it
                    sub_data_indexes_to_remove.push(index);
                }
            });
            sub_data_indexes_to_remove.reverse().forEach(data => {
                // Removes subject without lectures
                subject_details.splice(data, 1);
            });
            subject_details.forEach((data) => {
                // Filtering free live class data
                updateSubjectsFreeLiveClassData(data.slice(-1)[0], data[0], data[1]);
            });
            setSubjectDetails(subject_details);
            setFreeLiveClassData(free_live_class_data);
        }
    }, [live_class_unpurchased_course_details])

    useEffect(() => {
        prepareUnpurchasedCourseData()
    }, [prepareUnpurchasedCourseData])

    return {
        subject_details,
        free_live_class_data
    }
}

export default useLiveClassUnpurchasedCourseScreen;