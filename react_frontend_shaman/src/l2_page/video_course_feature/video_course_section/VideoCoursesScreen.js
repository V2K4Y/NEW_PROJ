import { useCallback, useEffect, useRef, useState } from 'react';
import { getParamValueOrPathNameFromMwebURL } from '../../../Constant';
import CoursesScreen from '../../../general_components/CoursesScreen';
import CourseBanners from '../../../general_components/CourseBanners';
import ShowParentOrListScreenModal from '../../../general_components/ShowParentOrListScreen';
import { useTranslation } from 'react-i18next';

const VideoCoursesScreen = ({ updateVideoCourseDataInState, video_courses_data, paymentSuccessCallback, video_course_api_response }) => {
    const {t, i18n} = useTranslation();
    const [show_next_modal, setShowNextModal] = useState(false);
    const video_course_id = useRef(null);

    const toggleNextModal = useCallback((course_id) => {
        // Checking sameness of "video_course_id" will prevent extra API call when the same video course is being opened twice consecutively
        if (video_course_id.current === course_id) {
            setShowNextModal(true);
            return;
        }
        video_course_id.current = course_id;
        updateVideoCourseDataInState(course_id, () => {
            setShowNextModal(true);
        });
    }, [updateVideoCourseDataInState])

    useEffect(() => {
        // This code is written to check whether we need to open the list screen or not. This case implies that user navigates here from homepage.
        const course_id = getParamValueOrPathNameFromMwebURL('vdco_id');
        if (course_id) {
            toggleNextModal(course_id);
        }
    }, [toggleNextModal])

    return (
        <div className="row h-100">
            {video_courses_data !== null && video_courses_data.length > 0
                ? <div className="col-12">
                    <CourseBanners banner_data={video_courses_data} bannerClickHandler={toggleNextModal} />
                    <CoursesScreen courses_data={video_courses_data} course_feature={t('courses.video_course.video')} courseClickHandler={toggleNextModal} translate={t} app_language={i18n.language} />
                </div>
                : null
            }
            {show_next_modal
                ? <ShowParentOrListScreenModal translate={t} app_language={i18n.language} paymentSuccessCallback={paymentSuccessCallback} course_api_response={video_course_api_response} hideModal={() => setShowNextModal(false)} is_video_course={true} />
                : null
            }
        </div>
    )
}

export default VideoCoursesScreen;