import { Component, createRef } from 'react';
import styles from './AddMoreExamsScreen2.module.css';
import { Modal, Accordion } from 'react-bootstrap';
import { egAPICall, BASE_URL, getCourseOrExamKeyword } from '../Constant';
import accordion_loader from '../general_components/loader/iPhone_loading.gif';
import CardImages from '../general_components/CardImage';
import MdArrowBackIosNew from '../general_components/EGBackArrow';

export class AddMoreExamsScreen2 extends Component {
    constructor(props) {
        super(props)

        this.state = {
            selected_l2_id: null,
            selected_l2_name: null,
            l0_name: null,
            l1_ds_array: [],
            all_exams_data: [],
            show_modal: false,
            show_accordion_loader: false,
            active_accordion_idx: null
        }
        this.ref_l2_page = createRef();
    }

    toggleModal(l0_name = null, l1_data_get_url = null) {
        this.setState({ show_modal: !this.state.show_modal }, () => {
            if (this.state.show_modal && l0_name !== null) {
                this.setState({
                    l0_name: l0_name
                });
                let callback = (eg_this, resp) => {
                    eg_this.setState({
                        l1_ds_array: resp.result.data
                    });
                }
                egAPICall(l1_data_get_url, callback, this, {}, null, true, true, 4);
            } else {
                this.setState({ selected_l2_id: null });
            }
        });
    }

    toggleL2Exams = (l2_id, l2_name) => {
        this.setState({
            selected_l2_id: l2_id, 
            selected_l2_name: l2_name,
        });
    }
    
    async openl2page() {
        if (this.state.selected_l2_id === null || this.state.selected_l2_name === null) {
            // Will return if user clicks without selecting any exam
            return;
        } 
        // Open the L2 page using the common function
        this.props.openL2PageCommonScreen1Screen2(this.state.selected_l2_id, this.state.selected_l2_name);
        // Close the current modal
        this.toggleModal();
    };

    getL2DetailsFromL1Id(l1_index) {
        if (this.state.l1_ds_array[l1_index].L2.length === 0) {
            let url = `/api/v1/ecatalog/L2/${this.state.l1_ds_array[l1_index].id}`;
            this.setState({ 
                show_accordion_loader: true,
                active_accordion_idx: l1_index
            });
            let callback = (eg_this, resp) => {
                let temp_l1_ds = eg_this.state.l1_ds_array;
                temp_l1_ds[l1_index].L2 = resp.result.data;
                eg_this.setState({
                    l1_ds_array: temp_l1_ds,
                    show_accordion_loader: false
                })
            }
            // Not showing global loader for this as gloabl loader is defined for full screen and this is accordion loader which doesn't cover full screen.
            egAPICall(url, callback, this, {}, null, false, true, 4);
        }
    }

    render() {
        return (
            <div className="row">
                <div className="col-12">
                    <Modal show={this.state.show_modal} fullscreen={true}>
                        <Modal.Header className={styles.l1_modal_header}><MdArrowBackIosNew className={styles.back_arrow_l1} onClick={() => this.toggleModal()}></MdArrowBackIosNew>{this.state.l0_name}</Modal.Header>
                        <Modal.Body className={styles.l1_modal_body}>
                            <Accordion alwaysOpen style={{ marginBottom: '3.1em' }}>
                                {this.state.l1_ds_array.map((data_l1, idx_l1) => {
                                    return (
                                        <Accordion.Item className={styles.details_pannel} eventKey={`${idx_l1}`} key={`l1_exams${idx_l1}`}>
                                            <Accordion.Header onClick={() => this.getL2DetailsFromL1Id(idx_l1)} className={`${styles.l1_cards} ${this.props.app_language === 'ar' ? styles.rtl_styles : styles.ltr_styles}`}  >{data_l1.name}</Accordion.Header>
                                            <Accordion.Body className={styles.pannel_body}>
                                                {this.state.show_accordion_loader && this.state.active_accordion_idx === idx_l1
                                                    ? <img src={accordion_loader} alt='img-loader' style={{ display: 'block', margin: 'auto', width: '30px' }}></img>
                                                    : <div className='row'>
                                                        {this.state.l1_ds_array[idx_l1].L2.map((data_l2, idx_l2) => {
                                                        return (
                                                            <div className='col-md-6 col-sm-6' key={`l2_exams${idx_l2}`}>
                                                                <div onClick={() => this.toggleL2Exams(parseInt(data_l2[1].split('/')[2]), data_l2[0])}>
                                                                    <div>
                                                                        <div className="row m-0" style={{ paddingTop: idx_l2 === 0 ? '0px' : '10px', paddingBottom: idx_l2 === this.state.l1_ds_array[idx_l1].L2.length - 1 ? '0px' : '10px', borderBottom: idx_l2 === this.state.l1_ds_array[idx_l1].L2.length - 1 ? '' : '1px solid rgba(128, 128, 128, 0.13)' }}>
                                                                            <div className={`col-2 m-auto ${styles.l2_data_cards_img_container}`} style={{ border: this.state.selected_l2_id === parseInt(data_l2[1].split('/')[2]) ? '1px solid red' : '1px solid #897c7c' }}>
                                                                                <CardImages image_src={`${BASE_URL}${data_l2[3]}`} />
                                                                            </div>
                                                                            <div className="col-10 d-flex align-items-center">
                                                                                <div className={styles.l2_data_cards_examname} style={{ fontWeight: this.state.selected_l2_id === parseInt(data_l2[1].split('/')[2]) ? 'bold' : '' }}>{data_l2[0]}</div>
                                                                            </div>
                                                                        </div>
                                                                    </div>
                                                                </div>
                                                            </div>
                                                        )
                                                    })}
                                                    </div>
                                                }
                                            </Accordion.Body>
                                        </Accordion.Item>
                                    )
                                })}
                            </Accordion>
                        </Modal.Body>
                        <div className={`d-flex justify-content-center ${styles.add_more_exams_button_bottom_nav}`}>
                            <button className={`d-block ${styles.add_more_examsl0_button}`} style = {this.state.selected_l2_id ? {backgroundColor: "rgb(228, 29, 29)", color: "white", border: "none", fontWeight: "600"} : {}} onClick={() => this.openl2page()}>
                                {this.state.selected_l2_id 
                                    ? `${this.props.translate('courses.add_more_exams.select_button.after_selection')}` + this.state.selected_l2_name 
                                    : `${this.props.translate('courses.add_more_exams.select_button.select')} ${this.props.translate(`courses.course_or_exam_keyword.${getCourseOrExamKeyword(false, false, true)}`)}`
                                }
                            </button>
                        </div>
                    </Modal>
                </div>
            </div>
        )
    }
}

export default AddMoreExamsScreen2