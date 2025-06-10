import { Component } from 'react';
import { importAllImages } from '../../../../Constant';
import styles from './LiveClassPurchasedCourseScreen.module.css';
import LiveClassScheduleData from './LiveClassScheduleData';
import { Form } from 'react-bootstrap';
import LiveClassGroupBySubjectAccordion from './LiveClassGroupBySubjectAccordion';
import Search from '../../../../general_components/Search/Search';

const images = importAllImages(require.context('../../assets', false, /\.(gif|jpe?g|svg)$/));

export default class LiveClassPurchasedCourseScreen extends Component {
    constructor(props) {
        super(props);

        this.state = {
            active_live_class_data: [],
            inactive_live_class_data: [],
            is_active_live_class_tab: null,
            subject_wise_sorting: false,
            is_courses_available: false,
            search_filter_data: []
        };
        this.is_component_mounted = false;
    }

    toggleLiveClassScreen(is_active_live_class_screen, data) {
        // Set the active tab and Update search_filter_data when switching tabs between upcoming and past classes.
        this.setState({
            is_active_live_class_tab: is_active_live_class_screen,
            search_filter_data: data
        });
    }

    preparePurchasedCourseSubjectsData(group_by_subject = false) {
        let subject_details = Object.entries(JSON.parse(this.props.live_class_purchased_course_details.course_description).subjects);
        let live_class_data = this.props.live_class_purchased_course_details.scheduled_classes_in_course;

        const filterActiveInactiveData = (data, is_active) => {
            // Filter live class data based on its active/inactive status
            let filter_data = [];
            if (group_by_subject) {
                filter_data = data.map(item => {
                    return [item[0], item[1], item[2].filter(innerArray => innerArray[9] === is_active)
                    ];
                });
                this.setState({ is_courses_available: (filter_data.filter(data => data[2].length > 0 )).length > 0 });
            } else {
                filter_data = data.filter(data => data[9] === is_active);
                this.setState({ is_courses_available: filter_data.length > 0 });
            }
            // Update search_filter_data based on subject-wise toggle (with or without subject grouping).
            if (this.state.is_active_live_class_tab === is_active) {
                this.setState({ search_filter_data: filter_data });
            }
            return filter_data;
        }

        if (subject_details.length > 0) {
            // Mapping subjects data using subject id if subject available
            if (group_by_subject) {
                let sub_data_indexes_to_remove = [];
                // Mapping subjects data using subject id
                subject_details.forEach((data, index) => {
                    const subject_data = live_class_data.filter((sub_data) => sub_data[1] === data[0]);
                    if (subject_data.length > 0) {
                        // Appending scheduled classes into subject details data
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
            } else {
                // Here we are appending subject data into scheduled classes based on subject id
                for (let i = 0; i < live_class_data.length; i++) {
                    for (let j = 0; j < subject_details.length; j++) {
                        if (live_class_data[i][1] === subject_details[j][0]) {
                            live_class_data[i].push(subject_details[j][1]);
                        }
                    }
                }
            }
        } else {
            // Appending 'undefined' if subject not available for consistency of final prepared DS. 
            // Additionally equality check with 'undefined' will later be used to make decisions as well.
            for (let i = 0; i < live_class_data.length; i++) {
                live_class_data[i].push(undefined);
            }
        }
        this.setState({
            active_live_class_data: filterActiveInactiveData(group_by_subject ? subject_details : live_class_data, true),
            inactive_live_class_data: filterActiveInactiveData(group_by_subject ? subject_details : live_class_data, false)
        }, () => {
            // The following decision will only be made the first time the component is mounted. Otherwise, if active data is present, it would trigger the upcoming classes repeatedly when the user toggles the subject-wise functionality.
            if (!this.is_component_mounted) {
                // If active live class is available then 'Upcoming Classes' will show first
                if (this.state.active_live_class_data.length !== 0) {
                    this.toggleLiveClassScreen(true, this.state.active_live_class_data);
                } else {
                    this.toggleLiveClassScreen(false, this.state.inactive_live_class_data);
                }
                this.is_component_mounted = true;
            }
        });
    }

    getSnapshotBeforeUpdate(prev_props) {
        function getDataHash(data) {
            let object_hash = "";
            for (let i = 0; i < data.length; ++i) {
                for (let j = 0; j < data[i].length; ++j) {
                    object_hash += String(data[i][j]);
                }
            }
            return object_hash;
        }
        // Comparing props value to detect whether it gets changed or not
        if (getDataHash(prev_props.live_class_purchased_course_details.scheduled_classes_in_course) !== getDataHash(this.props.live_class_purchased_course_details.scheduled_classes_in_course)) {
            return true;
        }
        return null;
    }

    toggleSubjectAndDateWiseData = () => {
        this.preparePurchasedCourseSubjectsData(!this.state.subject_wise_sorting);
        this.setState({subject_wise_sorting: !this.state.subject_wise_sorting});
    }

    componentDidUpdate(_, __, props_changed) {
        /* 
        Will take the value returned by 'getSnapshotBeforeUpdate' and call the function accordingly.
        As we need to call 'preparePurchasedCourseSubjectsData()' function in two cases - 
        1. When component renders which is taken care by 'componentDidMount'
        2. When we refresh the api call, we also need to update the state here. To do this, we are comparing props change
           through 'getSnapshotBeforeUpdate' and call this function whenever props get changed.
        */
        if (props_changed) {
            this.preparePurchasedCourseSubjectsData();
        }
    }

    checkLiveClassScheduleAvailability() {
        // To check if there is any class present in the course
        if (this.state.subject_wise_sorting) {
            const active_classes = this.state.active_live_class_data.filter(data => data[2].length > 0);
            const inactive_classes = this.state.inactive_live_class_data.filter(data => data[2].length > 0);
            return (active_classes.length > 0 && this.state.is_active_live_class_tab) || (inactive_classes.length > 0 && !this.state.is_active_live_class_tab);
        } else {
            return (this.state.active_live_class_data.length > 0 && this.state.is_active_live_class_tab) || (this.state.inactive_live_class_data.length > 0 && !this.state.is_active_live_class_tab)
        }
    }

    componentDidMount() {
        this.preparePurchasedCourseSubjectsData();
    }

    getCommonProps(data, for_active_class = false) {
        // It returns the props that need to send to the component
        const { translate, app_language, playVideo, downloadRecordedVideo, downloaded_videos_data, course_data, updateDownloadedData, getZoomSDKCredentials } = this.props;

        const common = {
            translate,
            app_language,
            live_class_data: data,
        };

        if (for_active_class) {
            return {
                ...common,
                getZoomSDKCredentials
            };
        }

        return {
            ...common,
            playVideo,
            downloadRecordedVideo,
            downloaded_videos_data,
            course_data,
            updateDownloadedData
        };
    }

    getSearchProps = (state_data_key) => {
        // It return the props for Search component based on active and inactive state key.
        return {
            data_to_be_filtered: this.state[state_data_key],
            setFilteredData: (data) => this.setState({ search_filter_data: data }),
            is_folder_screen: false,
            index_to_be_filtered_on: 2,
            grouped_by_subject: this.state.subject_wise_sorting,
            live_class_active_tab: this.state.is_active_live_class_tab,
            search_placeholder: this.state.subject_wise_sorting ? this.props.translate('courses.search_placeholder.subject') : this.props.translate('courses.search_placeholder.class')
        };
    };

    showSearch(state_data_key) {
        // Check whether and live class is present or not.
        const live_class_data = this.state[state_data_key];
        if (this.state.subject_wise_sorting) {
            // In case of subject grouping, live class data present on the 2nd index of array, therefore filterign the data and checking the length
            const filtered_data = live_class_data.filter(data => data[2].length > 0);
            return filtered_data.length > 1;
        }
        return live_class_data.length > 1;
    }

    render() {
        return (
            <div className=' d-flex flex-column' style={{ height: '84%'}}>
                <div className={`row  ${styles.live_class_header_tab}`}>
                    <div className={`col text-center ${this.state.is_active_live_class_tab ? styles.active_tab_list : styles.inactive_tab_list}`} onClick={() => this.toggleLiveClassScreen(true, this.state.active_live_class_data)}>{this.props.translate('courses.live_class.upcoming_classes')}</div>
                    <div className={`col text-center ${!this.state.is_active_live_class_tab ? styles.active_tab_list : styles.inactive_tab_list}`} onClick={() => this.toggleLiveClassScreen(false, this.state.inactive_live_class_data)}>{this.props.translate('courses.live_class.past_classes')}</div>
                </div>
                <div style={{ flexGrow: '1'}}>
                    {this.checkLiveClassScheduleAvailability()
                        ? Object.entries(JSON.parse(this.props.live_class_purchased_course_details.course_description).subjects).length > 0 
                            ? <div className="toggle_data_conatainer">
                                <div className='d-flex justify-content-between' style={{ margin: '10px 0', borderRadius: '8px', padding: '6px 6px', backgroundColor: 'rgba(128, 128, 128, 0.07)' }}>
                                    <div className='d-flex align-items-center' style={{ fontSize: '16px', fontWeight: '600' }}>{this.props.translate('courses.live_class.group_by_subject')}</div>
                                    <Form><Form.Switch checked={this.state.subject_wise_sorting} onChange={this.toggleSubjectAndDateWiseData} /></Form>
                                </div>
                              </div>
                            : null
                        : null
                    }
                    <div style={{ display: this.state.is_active_live_class_tab ? 'block' : 'none', height: '100%' }}>
                        <div className={`row ${this.state.search_filter_data?.length === 0 ? 'h-100' : ''}`}>
                            {this.showSearch('active_live_class_data')
                                 ?  <Search {...this.getSearchProps('active_live_class_data')} />
                                 : null
                            }
                            {this.state.search_filter_data.length !== 0 && this.state.search_filter_data.map((data, index) => {
                                return (
                                    <div className={`${this.state.subject_wise_sorting ? 'col-12' : 'col-md-6 col-sm-6'} ${!this.state.subject_wise_sorting && index % 2 === 1 ? 'ps-md-0 ps-sm-0' : ''}`} key={data[0]}>
                                        {this.state.subject_wise_sorting
                                            ? <LiveClassGroupBySubjectAccordion {...this.getCommonProps(data, true)} />
                                            : <LiveClassScheduleData {...this.getCommonProps(data, true)} /> 
                                        }
                                    </div>
                                )
                            })}
                        </div>
                    </div>
                    <div style={{ display: !this.state.is_active_live_class_tab ? 'block' : 'none', height: '100%' }}>
                        <div className={`row ${this.state.search_filter_data?.length === 0 ? 'h-100' : ''}`}>
                           {this.showSearch('inactive_live_class_data')
                                ?  <Search {...this.getSearchProps('inactive_live_class_data')} />
                                : null
                            }
                            {this.state.search_filter_data.length !== 0 && this.state.search_filter_data.map((data, index) => {
                                return (
                                    <div className={`${this.state.subject_wise_sorting ? 'col-12' : 'col-md-6 col-sm-6'} ${!this.state.subject_wise_sorting && index % 2 === 1 ? 'ps-md-0 ps-sm-0' : ''}`} key={data[0]}>
                                        {this.state.subject_wise_sorting
                                            ? <LiveClassGroupBySubjectAccordion {...this.getCommonProps(data)} />
                                            : <LiveClassScheduleData {...this.getCommonProps(data)} />
                                        }
                                    </div>
                                )
                            })}
                        </div>
                    </div>
                </div>
                {!this.checkLiveClassScheduleAvailability()
                    ? <div className={`d-flex justify-content-center align-items-center h-100 ${styles.live_class_not_available}`}>
                        <div>
                            <img className={styles.live_class_not_available_img} loading='lazy' src={images['unpurchased_course.svg']} alt='course not availabe'></img>
                            <div className={styles.live_class_not_available_msg}>
                                {this.state.is_active_live_class_tab ? this.props.translate('courses.live_class.no_upcoming_class') : this.props.translate('courses.live_class.no_past_class')}!
                            </div>
                        </div>
                    </div>
                    : null
                }
            </div>
        )
    }
}