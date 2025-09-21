import { useCallback, useEffect, useRef, useState } from 'react'
import { getParamValueOrPathNameFromMwebURL } from '../../../Constant';
import CoursesScreen from '../../../general_components/CoursesScreen';
import CourseBanners from '../../../general_components/CourseBanners';
import ShowParentOrListScreenModal from '../../../general_components/ShowParentOrListScreen';
import { useTranslation } from 'react-i18next';

export const ELibraryCoursesScreen = ({ state, handlers }) => {

    const {elibrary_courses_data, elibrary_course_api_response} = state;
    const {paymentSuccessCallback, updateELibraryCourseDataInState} = handlers;
    const {t, i18n} = useTranslation();
    const [show_next_modal, setShowNextModal] = useState(false);
    const ref_elibrary_course_id = useRef();

    const toggleModalELibraryScreen = useCallback((elibrary_course_id) => {
        // Avoid api call if same elibrary course opened twice consecutively
        if (ref_elibrary_course_id.current === elibrary_course_id) {
            setShowNextModal(true);
            return;
        }
        ref_elibrary_course_id.current = elibrary_course_id;
        updateELibraryCourseDataInState(elibrary_course_id, () => {
            setShowNextModal(true);
        });
    }, [updateELibraryCourseDataInState, setShowNextModal])

    useEffect(()=> {
        // This code is written to check whether we need to open the list screen or not. This case implies that user navigates here from homepage.
        const course_id = getParamValueOrPathNameFromMwebURL('ebco_id');
        if (course_id) {
            toggleModalELibraryScreen(course_id);
        }
    }, [toggleModalELibraryScreen])

    return (
        <div className="row h-100">
            <div className="col-12">
                <CourseBanners banner_data={elibrary_courses_data} bannerClickHandler={toggleModalELibraryScreen} />
                <CoursesScreen courses_data={elibrary_courses_data} course_feature={t('courses.elibrary.ebook')} courseClickHandler={toggleModalELibraryScreen} translate={t} app_language={i18n.language}/>
            </div>
            {show_next_modal
                ? <ShowParentOrListScreenModal translate={t} app_language={i18n.language} paymentSuccessCallback={paymentSuccessCallback} course_api_response={elibrary_course_api_response} hideModal={() => setShowNextModal(false)} is_elib={true} />
                : null
            }
        </div>
    )
}

export default ELibraryCoursesScreen;