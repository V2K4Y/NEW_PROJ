import { Component } from 'react';
import { custom_modal_styles, getParamValueOrPathNameFromMwebURL, importAllImages, overflow_multiline_text_style } from '../../Constant';
import { Card, Modal } from 'react-bootstrap';
import styles from './ParentFolderScreen.module.css';
import video_arrow from '../../assests/video_arrow.svg';
import ELibraryListScreenBase from '../../l2_page/elibrary_feature/elibrary_list_section/ELibraryListScreenBase';
import VideosListScreenBase from '../../l2_page/video_course_feature/video_list_section/VideoListScreenBase';
import MdArrowBackIosNew from '../EGBackArrow';
import Search from '../Search/Search';

const images = importAllImages(require.context('./assets', false, /\.(gif|jpe?g|svg)$/));

export default class ParentFolderScreen extends Component {
    constructor(props) {
        super(props);

        this.state = {
            select_folder_ds: null,
            // As the search parameter is empty and it should have all the data that need to be listed, it is initialised with the variable. This search_filter_data variable will have filtered data from Search component 
            search_filter_data: this.processFolderData()
        };
        this.data_index = this.props.is_video_course ? 6 : 3;
        this.course_feature_ui_name = this.props.is_video_course ? this.props.translate('courses.video_course.video') : this.props.translate('courses.elibrary.ebook');
        this.course_details_key = this.props.is_video_course ? 'video_course_details' : 'ebook_course_details';
    }

    toggleModalScreen(folder_ds) {
        this.setState({ select_folder_ds: folder_ds });
    }

    processFolderData() {
        const mapping_data = this.props.is_video_course ? this.props.course_api_response.folders_order : Object.entries(this.props.course_api_response.folder_details);
        // Process folder data for either video courses or eBooks
        return mapping_data.map((folder_data) => {
            const folder_ds = this.props.is_video_course ? [folder_data, this.props.course_api_response.folder_details[folder_data]] : folder_data;
            return { folder_ds };
        });
    }

    componentDidMount() {
        // This code is written to check whether we need to open the list screen and play video/open pdf. This case implies that user navigates here from URL
        const course_id = getParamValueOrPathNameFromMwebURL(this.props.is_video_course ? 'vdco_id' : 'ebco_id');
        const data_id = getParamValueOrPathNameFromMwebURL(this.props.is_video_course ? 'video_id' : 'ebook_id');
        if (course_id && data_id) {
            if (`${this.props.course_api_response[this.course_details_key][0]}` === course_id) {
                // Filtering the list data based on received id
                const course_list_data = this.props.course_api_response[this.course_details_key][6].filter(data => `${data[0]}` === data_id);
                // Filtering folder data based on folder id present in course_list_data
                const folder_data = Object.entries(this.props.course_api_response.folder_details).filter(data => data[0] === `${this.props.is_video_course ? course_list_data[0][6] : course_list_data[0][3]}`);
                this.toggleModalScreen(folder_data[0]);
            }
        }
    }

    render() {
        return (
            <>
                <div className="row h-100">
                    <div className="col-12">
                        <div className={`row ${this.state.search_filter_data?.length === 0 ? 'h-100 flex-grow-1' : ''}`}
 style={{ margin: '0.7em 0.2em' }}>
                            {this.processFolderData().length > 1 
                                ? <Search data_to_be_filtered={this.processFolderData()} setFilteredData={(data) => this.setState({ search_filter_data: data })} is_folder_screen={true} search_placeholder={this.props.translate('courses.search_placeholder.folder')} />
                                : null
                            }       
                            {this.state.search_filter_data.map(({folder_ds}) => {
                                return (
                                    <div className='col-12 col-md-6 col-sm-6' key={folder_ds[0]}>
                                        <Card className={styles.parent_cards} onClick={() => { this.toggleModalScreen(folder_ds) }}>
                                            <Card.Body style={{ padding: '0.2rem' }}>
                                                <div className="row">
                                                    <div className='col-2 m-auto'>
                                                        <img loading='lazy' src={this.props.is_video_course ? images['video_img.svg'] : images['elib_img.svg']} alt='img' />
                                                    </div>
                                                    <div className="col-8 d-flex flex-column" style={{ margin: 'auto 0', paddingInlineStart: '0' }}>
                                                        <span className={`${styles.parent_cards_section}`} style={{ fontWeight: '500', fontSize: '0.9em', ...overflow_multiline_text_style }}>{folder_ds[1]}</span>
                                                        <span className={`${styles.parent_cards_section}`} style={{ color: 'rgb(159, 29, 29)', fontWeight: '400', fontSize: '0.85em' }}>
                                                            {this.props.course_api_response[this.course_details_key][6].filter(data =>  data[this.data_index ] === (+folder_ds[0])).length}&nbsp;
                                                            {this.props.course_api_response[this.course_details_key][6].filter(data => data[this.data_index] === (+folder_ds[0])).length > 1
                                                                ? this.course_feature_ui_name + 's'
                                                                : this.course_feature_ui_name
                                                            }
                                                        </span>
                                                    </div>
                                                    <div className="col-2 d-flex justify-content-end">
                                                        <img style={{ width: '1.8em', transform: this.props.app_language === 'ar' ? 'rotate(180deg)' : '' }} src={video_arrow} alt='video-arrow' />
                                                    </div>
                                                </div>
                                            </Card.Body>
                                        </Card>
                                    </div>
                                )
                            })}
                        </div>
                    </div>
                </div>
                {this.state.select_folder_ds !== null
                    ? <Modal show={this.state.select_folder_ds !== null} fullscreen={true}>
                        <Modal.Header style={{ ...custom_modal_styles.modal_header }}>
                            <MdArrowBackIosNew onClick={() => { this.toggleModalScreen(null) }}></MdArrowBackIosNew>
                            <div style={{ fontWeight: '600' }}>{this.state.select_folder_ds[1]}</div>
                        </Modal.Header>
                        <Modal.Body style={custom_modal_styles.modal_body}>
                            {this.props.is_video_course
                                ? <VideosListScreenBase translate={this.props.translate} app_language={this.props.app_language} paymentSuccessCallback={this.props.paymentSuccessCallback} video_course_api_response={this.props.course_api_response} folder_id={+this.state.select_folder_ds[0]} />
                                : <ELibraryListScreenBase translate={this.props.translate} paymentSuccessCallback={this.props.paymentSuccessCallback} elibrary_course_api_response={this.props.course_api_response[this.course_details_key]} folder_id={+this.state.select_folder_ds[0]} allow_e_books_download={this.props.course_api_response.allow_e_books_download}/>
                            }
                        </Modal.Body>
                    </Modal>
                    : null
                }
            </>
        )
    }
}