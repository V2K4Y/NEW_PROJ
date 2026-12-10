import { BASE_URL, banner_styles } from '../../../Constant';
import CartPage from '../../cart_page/cart_page';
import { Loader } from '../../../general_components/loader/Loader';
import ErrorHandling from '../../../general_components/ErrorHandling';
import CardImages from '../../../general_components/CardImage';
import CourseHighLightsAndDescription from '../../../general_components/CourseHighLightsAndDescription';
import Search from '../../../general_components/Search/Search';
import { ELibraryCard } from './ELibraryCard';
import { useELibraryListScreenBase } from '../../../hooks/useELibraryListScreenBase';
import { useTranslation } from 'react-i18next';
import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';

const ELibraryListScreenBase = forwardRef(({ elibrary_course_api_response, folder_id, allow_e_books_download, paymentSuccessCallback }, ref) => {
console.log("elib rend");
    const { t } = useTranslation();
    const child_ref = useRef();

    const {
        iframe_url_cart_page, api_call_data_loading,
        downloaded_ebook_data,
        loader_text, search_filter_data,
        show_api_call_error_msg,
        setIframeUrlCartPage,
        errorStateHandler, updateLoaderState,
        openCartPage, handleSetFilteredData,
        updateLoaderText,
        updateDownloadedData
    } = useELibraryListScreenBase({ elibrary_course_api_response });

    useImperativeHandle(ref, () => ({
        calculateDescriptionHeight() {
            if (child_ref.current?.calculateDescriptionHeight) {
                child_ref.current.calculateDescriptionHeight();
            }
        }
    }));

    useEffect(() => {
        if (child_ref.current?.calculateDescriptionHeight) {
            child_ref.current.calculateDescriptionHeight();
        }
    }, []);

    return (
        <div className="row h-100">
            {api_call_data_loading
                ? <Loader loader_text={loader_text} />
                : null
            }
            {elibrary_course_api_response.length > 0 && downloaded_ebook_data !== null
                ? <div className="col-12 d-flex flex-column">
                    <div style={banner_styles}>
                        <CardImages image_src={`${BASE_URL}${elibrary_course_api_response[3]}`} />
                    </div>
                    {/*  
                        1. - "ref={(ref) => this.child_ref = ref}"" Pass reference to Parent Component
                        2. - refrence = https://stackoverflow.com/questions/37647061/how-do-i-access-refs-of-a-child-component-in-the-parent-component#answer-46467721
                    */}
                    <CourseHighLightsAndDescription translate={t} course_api_response={elibrary_course_api_response} ref={child_ref} />
                    <div className='flex-grow-1' style={{ margin: '0.83em 0.7em' }}>
                        <div className={`row ${search_filter_data?.length === 0 ? 'h-100' : ''}`}>
                            {elibrary_course_api_response[6].length > 1
                                ? <Search data_to_be_filtered={elibrary_course_api_response[6]} setFilteredData={handleSetFilteredData} is_folder_screen={false} search_placeholder={t('courses.search_placeholder.ebook')} />
                                : null
                            }
                            {search_filter_data.filter(elib_ds => elib_ds[3] === folder_id).map((data, index) => {
                                return (
                                    <div className={`col-12 col-md-6 col-sm-6 ${index % 2 === 1 ? 'ps-md-0 ps-sm-0' : ''}`} key={data[0]}>
                                        <ELibraryCard
                                            state={{
                                                course_api_response: elibrary_course_api_response,
                                                data,
                                                downloaded_ebook_data,
                                                allow_e_books_download
                                            }}
                                            handlers={{
                                                updateLoaderState,
                                                updateLoaderText,
                                                errorStateHandler,
                                                openCartPage,
                                                updateDownloadedData
                                            }}
                                        />
                                    </div>
                                )
                            })}
                        </div>
                    </div>
                </div>
                : null
            }
            {iframe_url_cart_page ? <CartPage translate={t} iframe_url_cart_page={iframe_url_cart_page} paymentSuccessCallback={paymentSuccessCallback} resetCartPageModalState={() => setIframeUrlCartPage(null)} /> : null}
            {show_api_call_error_msg !== null
                ? <ErrorHandling errorStateHandler={errorStateHandler} />
                : null
            }
        </div>
    )
})

export default ELibraryListScreenBase;