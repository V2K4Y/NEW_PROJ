import React, { Component, createRef } from 'react';
import { MdOutlineExpandMore, MdOutlineExpandLess } from "react-icons/md";
import start_icon from '../assests/star_icon.png';
import $ from 'jquery';

export default class CourseHighLightsAndDescription extends Component {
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

    constructor(props) {
        super(props);
        this.state = {
            show_expand_collapse_arrow: false,
            is_text_expanded: false
        };
        this.ref_course_description = createRef();
        this.description_collapsed_height = "2.9rem";
        this.description_max_height = 0;
        // courses api response
        this.description_index = this.props.course_key === "video_course_key" ? 9 : 8;
        this.highlights_index = this.props.course_key === "video_course_key" ? 10 : 9;
        this.parsed_data = JSON.parse(this.props.course_api_response[this.description_index]);
        this.highlights_data = this.parsed_data && this.parsed_data.custom_highlights !== undefined ? this.parsed_data.custom_highlights : this.props.course_api_response[this.highlights_index];
    }

    componentDidMount() {
        this.calculateDescriptionHeight();
    }

    // Function to calculate height of description
    calculateDescriptionHeight = () => {
        const description_element = $(this.ref_course_description.current);
        // Temporarily remove the height to calculate the full height
        description_element.css("height", "auto");
        this.description_max_height = description_element.height();
        this.setState({ show_expand_collapse_arrow: false });
        // To set the height of description and show expand/collapse button accordingly
        if (this.description_max_height > 48) {
            $(this.ref_course_description.current).css("height", this.description_collapsed_height);
            this.setState({
                is_text_expanded: false,
                show_expand_collapse_arrow: true
            });
        }
    }

    toggleDescription() {
        this.setState(
            (prev_state) => ({ is_text_expanded: !prev_state.is_text_expanded }),() => {
                const description_element = this.ref_course_description.current;
                if (description_element) {
                    description_element.style.height = this.state.is_text_expanded ? `${this.description_max_height}px` : this.description_collapsed_height;
                }
            }
        );
    }

    render() {
        return (
            <div className="row" style={{ margin: '5px' }}>
                <div style={{ padding: '0 12px', fontSize: '14px', fontWeight: '400' }}>
                    {(this.props.course_api_response[this.highlights_index] || this.props.course_api_response[this.description_index]) ? <b>{this.props.translate('courses.highlights_and_description.about_course')}:</b> : null }
                    <div>
                        {(this.highlights_data)
                            ? this.highlights_data.map((item, id) => (
                                <div className="d-flex align-items-center" key={id}>
                                    <img className="h-25" src={start_icon} alt="star icon" style={{ marginInlineEnd: '0.5em' }} />
                                    <div>{item}</div>
                                </div>
                            ))
                            : null
                        }
                    </div>
                    {this.props.course_api_response[this.description_index]
                        ? <>
                            <div ref={this.ref_course_description} style={{ overflow: 'hidden', transition: 'height 0.5s ease'}}>
                                {this.parsed_data.about}
                            </div>
                            {this.state.show_expand_collapse_arrow
                                ? <div className="d-flex justify-content-center" onClick={() => this.toggleDescription()}>
                                    <button type="button" className="btn btn-danger btn-sm mt-2 mb-1 d-flex align-items-center justify-content-between" style={{ padding: '0 8px', boxShadow: 'none', fontSize: '12px', borderRadius: '12px' }} aria-expanded={this.state.is_text_expanded}>
                                        {this.state.is_text_expanded ? this.props.translate('courses.highlights_and_description.show_less') + ' ' : this.props.translate('courses.highlights_and_description.show_more') + ' '}
                                        {this.state.is_text_expanded ? <MdOutlineExpandLess style={{ marginInlineStart: '3px'}}/> : <MdOutlineExpandMore style={{ marginInlineStart: '3px'}}/>}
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
    }
}