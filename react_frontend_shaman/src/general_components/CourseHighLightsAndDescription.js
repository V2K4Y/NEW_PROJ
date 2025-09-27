import { MdOutlineExpandMore, MdOutlineExpandLess } from "react-icons/md";
import start_icon from '../assests/star_icon.png';
import $ from 'jquery';
import { forwardRef, useCallback, useEffect, useImperativeHandle, useRef, useState } from "react";
import { useTranslation } from "react-i18next";

const CourseHighLightsAndDescription = forwardRef(({ course_api_response, course_key }, ref) => {
    /*
        This class is defined to show course description & highlights.
        Props received by this class-
        1. course_api_response - DS of this prop is details of course description & highlights. 
            (a) DS of 'course_api_response':
                0 - course_id
                1 - course name
                2 - course logo mobile
                3 - course logo mobile
                4 - original price
                5 - current price
                6 - ebook list {} || video_course_list
                7 - is_course_purchased
                8 - course decription (ebbok) || Validity in video List
                9 - course highlights list for ebbok || course decription for video list
                10. - course highlights list for video
    */

    const { t } = useTranslation();
    const [show_expand_collapse_arrow, setShowExpandCollapseArrow] = useState(false);
    const [is_text_expanded, setIsTextExpanded] = useState(false);

    const ref_course_description = useRef(null);
    const description_collapsed_height = "2.9rem";
    const description_max_height = useRef(0);
    const description_index = course_key === "video_course_key" ? 9 : 8;
    const highlights_index = course_key === "video_course_key" ? 10 : 9;
    const parsed_data = JSON.parse(course_api_response[description_index]);
    const highlights_data = parsed_data && parsed_data.custom_highlights !== undefined ? parsed_data.custom_highlights : course_api_response[highlights_index];

    const toggleDescription = () => {
        setIsTextExpanded((prev) => {
            const new_state = !prev;
            const description_element = ref_course_description.current;
            if (description_element) {
                description_element.style.height = new_state
                    ? `${description_max_height.current}px`
                    : description_collapsed_height;
            }

            return new_state;
        });
    };

    const calculateDescriptionHeight = useCallback(() => {
        // Function to calculate height of description
        const description_element = $(ref_course_description.current);
        // Temporarily remove the height to calculate the full height
        description_element.css("height", "auto");
        description_max_height.current = description_element.height();
        setShowExpandCollapseArrow(false);
        // To set the height of description and show expand/collapse button accordingly
        if (description_max_height.current > 48) {
            $(ref_course_description.current).css("height", description_collapsed_height);
            setIsTextExpanded(false);
            setShowExpandCollapseArrow(true);
        }
    }, [])

    useImperativeHandle(ref, () => ({
        // Expose methods to parent via ref
        calculateDescriptionHeight: calculateDescriptionHeight
    }));

    useEffect(() => {
        calculateDescriptionHeight();
    }, [calculateDescriptionHeight]);

    return (
        <div className="row" style={{ margin: '5px' }}>
            <div style={{ padding: '0 12px', fontSize: '14px', fontWeight: '400' }}>
                {(course_api_response[highlights_index] || course_api_response[description_index]) ? <b>{t('courses.highlights_and_description.about_course')}:</b> : null}
                <div>
                    {(highlights_data)
                        ? highlights_data.map((item, id) => (
                            <div className="d-flex align-items-center" key={id}>
                                <img className="h-25" src={start_icon} alt="star icon" style={{ marginInlineEnd: '0.5em' }} />
                                <div>{item}</div>
                            </div>
                        ))
                        : null
                    }
                </div>
                {course_api_response[description_index]
                    ? <>
                        <div ref={ref_course_description} style={{ overflow: 'hidden', transition: 'height 0.5s ease' }}>
                            {parsed_data.about}
                        </div>
                        {show_expand_collapse_arrow
                            ? <div className="d-flex justify-content-center" onClick={() => toggleDescription()}>
                                <button type="button" className="btn btn-danger btn-sm mt-2 mb-1 d-flex align-items-center justify-content-between" style={{ padding: '0 8px', boxShadow: 'none', fontSize: '12px', borderRadius: '12px' }} aria-expanded={is_text_expanded}>
                                    {is_text_expanded ? t('courses.highlights_and_description.show_less') + ' ' : t('courses.highlights_and_description.show_more') + ' '}
                                    {is_text_expanded ? <MdOutlineExpandLess style={{ marginInlineStart: '3px' }} /> : <MdOutlineExpandMore style={{ marginInlineStart: '3px' }} />}
                                </button>
                            </div>
                            : null
                        }
                    </>
                    : null
                }
            </div>
        </div>
    );
})

export default CourseHighLightsAndDescription